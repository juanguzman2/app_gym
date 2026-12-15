import { blockMuscleSessions, type ExercisesById } from './sessions';
import type { IsoDate, Muscle, RotationEntry, RotationLetter, Session } from './types';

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

/**
 * Ejercicio de la rotación para hoy. Si el que toca está en `avoidExerciseIds`
 * (por dolor), avanza a la siguiente letra que no lo esté.
 */
export function pickRotationExercise(params: {
  rotation: RotationEntry[];
  muscle: Muscle;
  letter: RotationLetter;
  avoidExerciseIds?: number[];
}): { letter: RotationLetter; exerciseId: number } | null {
  const { rotation, muscle, letter, avoidExerciseIds = [] } = params;
  const start = ROTATION_LETTERS.indexOf(letter);
  let fallback: { letter: RotationLetter; exerciseId: number } | null = null;
  for (let i = 0; i < ROTATION_LETTERS.length; i++) {
    const candidate = letterAt(start + i);
    const exerciseId = exerciseIdForLetter(rotation, muscle, candidate);
    if (exerciseId === null) continue;
    fallback ??= { letter: candidate, exerciseId };
    if (!avoidExerciseIds.includes(exerciseId)) return { letter: candidate, exerciseId };
  }
  return fallback;
}
