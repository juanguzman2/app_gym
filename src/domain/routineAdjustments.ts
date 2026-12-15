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

/** Series totales por músculo de una sesión planeada (para revisar la plantilla). */
export function setsByMuscle(planned: PlannedExercise[]): { muscle: Muscle; sets: number }[] {
  const totals = new Map<Muscle, number>();
  for (const p of planned) totals.set(p.exercise.muscle, (totals.get(p.exercise.muscle) ?? 0) + p.sets);
  return [...totals].map(([muscle, sets]) => ({ muscle, sets }));
}

/** Frases para mostrar el ajuste de un bloque: "Sin bíceps", "Pecho −1 serie por ejercicio"… */
export function describeRoutineAdjustment(
  adjustment: RoutineAdjustment,
  label: (muscle: Muscle) => string,
): string[] {
  const lines: string[] = [];
  if (adjustment.removeMuscles.length > 0) {
    lines.push(`Sin ${joinWithY(adjustment.removeMuscles.map((m) => label(m).toLowerCase()))}`);
  }
  for (const [muscle, sets] of Object.entries(adjustment.setOverrideByMuscle)) {
    lines.push(`${label(muscle)} a ${sets} series`);
  }
  for (const [muscle, delta] of Object.entries(adjustment.setDeltaByMuscle)) {
    lines.push(`${label(muscle)} ${formatDelta(delta)} por ejercicio`);
  }
  if (adjustment.setDeltaOthers !== 0) {
    const others = lines.length > 0 ? 'El resto' : 'Todo';
    lines.push(`${others} ${formatDelta(adjustment.setDeltaOthers)} por ejercicio`);
  }
  return lines.length > 0 ? lines : ['Sin cambios'];
}

function joinWithY(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`;
}

function formatDelta(delta: number): string {
  const n = Math.abs(delta);
  return `${delta < 0 ? '−' : '+'}${n} ${n === 1 ? 'serie' : 'series'}`;
}
