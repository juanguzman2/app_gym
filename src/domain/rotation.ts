import { blockMuscleSessions, type ExercisesById } from './sessions';
import type { Exercise, HomeOk, IsoDate, Muscle, RotationEntry, RotationLetter, Session } from './types';

export const ROTATION_LETTERS: readonly RotationLetter[] = ['A', 'B', 'C', 'D'];

/**
 * Regla 2. A → B → C → D → A según las sesiones completadas de ese músculo
 * en el bloque (no por días de calendario): saltarse un día no rompe la rotación.
 */
export function nextRotationLetter(params: {
  muscle: Muscle;
  blockId: number;
  sessions: Session[];
  exercisesById: ExercisesById;
  beforeDate: IsoDate;
}): RotationLetter {
  const done = blockMuscleSessions(params).length;
  return letterAt(done);
}

export function letterAt(index: number): RotationLetter {
  return ROTATION_LETTERS[index % ROTATION_LETTERS.length] as RotationLetter;
}

export function exerciseIdForLetter(
  rotation: RotationEntry[],
  muscle: Muscle,
  letter: RotationLetter,
): number | null {
  return rotation.find((r) => r.muscle === muscle && r.letter === letter)?.exerciseId ?? null;
}

/** Se puede hacer en casa con mancuernas ("sí" o "con banco"). */
export function canDoAtHome(homeOk: HomeOk): boolean {
  return homeOk === 'si' || homeOk === 'con_banco';
}

/**
 * Ejercicio de la rotación para hoy.
 * - Si el que toca está en `avoidExerciseIds` (por dolor), avanza a la
 *   siguiente letra que no lo esté (si todas lo están, se queda con la primera).
 * - Con `atHome`, solo sirven las letras que se hacen en casa (regla 2):
 *   salta a la siguiente marcada "sí" o "con banco"; si no hay, null.
 */
export function pickRotationExercise(params: {
  rotation: RotationEntry[];
  muscle: Muscle;
  letter: RotationLetter;
  avoidExerciseIds?: number[];
  atHome?: { exercisesById: ReadonlyMap<number, Pick<Exercise, 'homeOk'>> };
}): { letter: RotationLetter; exerciseId: number } | null {
  const { rotation, muscle, letter, avoidExerciseIds = [], atHome } = params;
  const start = ROTATION_LETTERS.indexOf(letter);
  let fallback: { letter: RotationLetter; exerciseId: number } | null = null;
  for (let i = 0; i < ROTATION_LETTERS.length; i++) {
    const candidate = letterAt(start + i);
    const exerciseId = exerciseIdForLetter(rotation, muscle, candidate);
    if (exerciseId === null) continue;
    if (atHome) {
      const exercise = atHome.exercisesById.get(exerciseId);
      if (!exercise || !canDoAtHome(exercise.homeOk)) continue;
    }
    fallback ??= { letter: candidate, exerciseId };
    if (!avoidExerciseIds.includes(exerciseId)) return { letter: candidate, exerciseId };
  }
  return fallback;
}

/** Orden en que se muestran los músculos de la rotación. */
const ROTATION_MUSCLE_ORDER: Muscle[] = ['hombro_lateral', 'biceps', 'triceps', 'gemelos'];

export interface RotationTableRow {
  muscle: Muscle;
  entries: { letter: RotationLetter; exercise: Exercise | null }[];
}

/** La rotación A–D agrupada por músculo, para el editor del Programa. */
export function rotationTable(rotation: RotationEntry[], exercisesById: ExercisesById): RotationTableRow[] {
  const muscles = [...new Set(rotation.map((r) => r.muscle))].sort((a, b) => {
    const ia = ROTATION_MUSCLE_ORDER.indexOf(a);
    const ib = ROTATION_MUSCLE_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  return muscles.map((muscle) => ({
    muscle,
    entries: ROTATION_LETTERS.map((letter) => {
      const id = exerciseIdForLetter(rotation, muscle, letter);
      return { letter, exercise: id === null ? null : (exercisesById.get(id) ?? null) };
    }),
  }));
}
