import type { ExercisesById } from './sessions';
import type {
  BlockRoutineAdjustments,
  Exercise,
  Muscle,
  Routine,
  RoutineAdjustment,
} from './types';

export const NO_ADJUSTMENT: RoutineAdjustment = {
  removeMuscles: [],
  setOverrideByMuscle: {},
  setDeltaByMuscle: {},
  setDeltaOthers: 0,
};

export interface PlannedExercise {
  exercise: Exercise;
  sortOrder: number;
  /** Series de la plantilla. */
  baseSets: number;
  /** Series para hoy tras aplicar el ajuste del bloque. */
  sets: number;
}

/**
 * Genera la sesión de upper/lower del día aplicando el ajuste del bloque
 * sobre la plantilla. Nunca baja de 1 serie un ejercicio que no se quita.
 */
export function applyRoutineAdjustment(
  routine: Routine,
  adjustment: RoutineAdjustment,
  exercisesById: ExercisesById,
): PlannedExercise[] {
  return [...routine.exercises]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((re) => {
      const exercise = exercisesById.get(re.exerciseId);
      if (!exercise || adjustment.removeMuscles.includes(exercise.muscle)) return [];
      const override = adjustment.setOverrideByMuscle[exercise.muscle];
      const delta = adjustment.setDeltaByMuscle[exercise.muscle] ?? adjustment.setDeltaOthers;
      const sets = override ?? Math.max(1, re.targetSets + delta);
      return [{ exercise, sortOrder: re.sortOrder, baseSets: re.targetSets, sets }];
    });
}

const ARM_SHOULDER_MUSCLES: Muscle[] = ['hombro_lateral', 'biceps'];

/**
 * Ajustes del CLAUDE.md ("Ajustes en el upper/lower durante cada bloque"):
 * - Hombro lateral + bíceps: en Upper se quitan curl y elevación lateral (el
 *   press se queda), pecho y espalda −1 serie por ejercicio (7 → 5). Lower −1.
 * - Tríceps + gemelos: se quitan tríceps (Upper) y gemelos (Lower); el resto −1.
 * - Mantenimiento: upper/lower normal, tríceps a 3 series.
 */
export function programRoutineAdjustments(muscles: Muscle[]): BlockRoutineAdjustments {
  const isArmShoulderBlock = muscles.some((m) => ARM_SHOULDER_MUSCLES.includes(m));
  const maintenance: RoutineAdjustment = { ...NO_ADJUSTMENT, setOverrideByMuscle: { triceps: 3 } };
  const lower: RoutineAdjustment = { ...NO_ADJUSTMENT, removeMuscles: [...muscles], setDeltaOthers: -1 };
  const upper: RoutineAdjustment = isArmShoulderBlock
    ? { ...NO_ADJUSTMENT, removeMuscles: [...muscles], setDeltaByMuscle: { pecho: -1, espalda: -1 } }
    : { ...NO_ADJUSTMENT, removeMuscles: [...muscles], setDeltaOthers: -1 };
  return {
    specialization: { upper, lower },
    maintenance: { upper: maintenance, lower: maintenance },
  };
}
