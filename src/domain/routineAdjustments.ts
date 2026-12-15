import { sortBlocks, type Phase } from './blocks';
import type { ExercisesById } from './sessions';
import type {
  Block,
  BlockRoutineAdjustments,
  Exercise,
  Muscle,
  Routine,
  RoutineAdjustment,
  RoutineExercise,
  RoutineKind,
} from './types';

export const NO_ADJUSTMENT: RoutineAdjustment = {
  removeMuscles: [],
  setOverrideByMuscle: {},
  setDeltaByMuscle: {},
  setDeltaCompound: 0,
  setDeltaOthers: 0,
};

/** ¿El ajuste cambia algo? (compara contenido: los bloques vienen de JSON). */
export function hasAdjustment(adjustment: RoutineAdjustment): boolean {
  return (
    adjustment.removeMuscles.length > 0 ||
    Object.keys(adjustment.setOverrideByMuscle).length > 0 ||
    Object.values(adjustment.setDeltaByMuscle).some((d) => d !== 0) ||
    adjustment.setDeltaCompound !== 0 ||
    adjustment.setDeltaOthers !== 0
  );
}

export interface PlannedExercise {
  /** id de la fila en routine_exercises */
  entryId: number;
  /** El ejercicio con las reps de esta plantilla (si la plantilla las cambia). */
  exercise: Exercise;
  sortOrder: number;
  /** Series de la plantilla. */
  baseSets: number;
  /** Series para hoy tras aplicar el ajuste del bloque. */
  sets: number;
  /** Nota del ejercicio en esta plantilla. */
  note: string | null;
}

/** El ejercicio tal como se hace en esta plantilla: con sus reps si las cambia. */
export function exerciseInRoutine(exercise: Exercise, entry: Pick<RoutineExercise, 'repMin' | 'repMax'>): Exercise {
  if (entry.repMin === null || entry.repMax === null) return exercise;
  return { ...exercise, repMin: entry.repMin, repMax: entry.repMax };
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
      const delta =
        adjustment.setDeltaByMuscle[exercise.muscle] ??
        (exercise.isCompound ? adjustment.setDeltaCompound : adjustment.setDeltaOthers);
      const sets = override ?? Math.max(1, re.targetSets + delta);
      return [
        {
          entryId: re.id,
          exercise: exerciseInRoutine(exercise, re),
          sortOrder: re.sortOrder,
          baseSets: re.targetSets,
          sets,
          note: re.note,
        },
      ];
    });
}

/**
 * Ajustes del CLAUDE.md ("Cómo queda cada sesión en cada fase"):
 * - Especialización: se quita el trabajo directo de los músculos del bloque,
 *   los compuestos restan 1 serie y los aislamientos de otros músculos (y el
 *   abdomen) quedan igual. Igual en upper y lower.
 * - Mantenimiento: la rutina base sin cambios.
 */
export function programRoutineAdjustments(muscles: Muscle[]): BlockRoutineAdjustments {
  const specialization = (): RoutineAdjustment => ({
    ...NO_ADJUSTMENT,
    removeMuscles: [...muscles],
    setDeltaCompound: -1,
  });
  return {
    specialization: { upper: specialization(), lower: specialization() },
    maintenance: { upper: { ...NO_ADJUSTMENT }, lower: { ...NO_ADJUSTMENT } },
  };
}

const CALVES = 'gemelos';

/**
 * Ajuste que toca hoy para una plantilla según la fase del bloque.
 * Regla 7: sin el visto bueno del fisio no hay gemelos de especialización,
 * así que los gemelos del lower se quedan como en la rutina base.
 */
export function gymAdjustment(params: {
  phase: Phase;
  block: Block | null;
  kind: RoutineKind;
  physioOkCalves: boolean;
}): RoutineAdjustment {
  const { phase, block, kind, physioOkCalves } = params;
  if (!block || phase === 'fuera') return NO_ADJUSTMENT;
  const adjustment =
    phase === 'especializacion'
      ? block.routineAdjustments.specialization[kind]
      : block.routineAdjustments.maintenance[kind];
  if (!physioOkCalves && adjustment.removeMuscles.includes(CALVES)) {
    return { ...adjustment, removeMuscles: adjustment.removeMuscles.filter((m) => m !== CALVES) };
  }
  return adjustment;
}

export interface PhaseColumn {
  /** "M", "E1", "E2"… */
  key: string;
  muscles: Muscle[];
  blockNumbers: number[];
}

export interface PhaseTableRow {
  entryId: number;
  exercise: Exercise;
  note: string | null;
  /** Series por columna, en el orden de `columns`; `null` = se quita. */
  sets: (number | null)[];
}

export interface PhaseTable {
  columns: PhaseColumn[];
  rows: PhaseTableRow[];
}

/**
 * "Cómo queda cada sesión en cada fase": M (la plantilla tal cual) y una
 * columna por cada especialización distinta (E1 = la del primer bloque…).
 */
export function routinePhaseTable(params: {
  routine: Routine;
  blocks: Block[];
  exercisesById: ExercisesById;
  physioOkCalves: boolean;
}): PhaseTable {
  const { routine, blocks, exercisesById, physioOkCalves } = params;
  const muscleKey = (muscles: Muscle[]) => [...muscles].sort().join('+');

  const groups: { muscles: Muscle[]; blocks: Block[] }[] = [];
  for (const block of sortBlocks(blocks)) {
    const group = groups.find((g) => muscleKey(g.muscles) === muscleKey(block.muscles));
    if (group) group.blocks.push(block);
    else groups.push({ muscles: block.muscles, blocks: [block] });
  }

  const columns: PhaseColumn[] = [
    { key: 'M', muscles: [], blockNumbers: [] },
    ...groups.map((g, i) => ({
      key: `E${i + 1}`,
      muscles: g.muscles,
      blockNumbers: g.blocks.map((b) => b.number),
    })),
  ];
  const plans = [
    applyRoutineAdjustment(routine, NO_ADJUSTMENT, exercisesById),
    ...groups.map((g) =>
      applyRoutineAdjustment(
        routine,
        gymAdjustment({ phase: 'especializacion', block: g.blocks[0] ?? null, kind: routine.kind, physioOkCalves }),
        exercisesById,
      ),
    ),
  ];

  const base = plans[0] ?? [];
  return {
    columns,
    rows: base.map((p) => ({
      entryId: p.entryId,
      exercise: p.exercise,
      note: p.note,
      sets: plans.map((plan) => plan.find((x) => x.entryId === p.entryId)?.sets ?? null),
    })),
  };
}

/** Series totales por músculo de una sesión planeada (para revisar la plantilla). */
export function setsByMuscle(planned: PlannedExercise[]): { muscle: Muscle; sets: number }[] {
  const totals = new Map<Muscle, number>();
  for (const p of planned) totals.set(p.exercise.muscle, (totals.get(p.exercise.muscle) ?? 0) + p.sets);
  return [...totals].map(([muscle, sets]) => ({ muscle, sets }));
}

/** Frases para mostrar el ajuste de un bloque: "Sin bíceps", "Compuestos −1 serie por ejercicio"… */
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
  const { setDeltaCompound: compound, setDeltaOthers: others } = adjustment;
  if (compound === others) {
    if (others !== 0) lines.push(`${lines.length > 0 ? 'El resto' : 'Todo'} ${formatDelta(others)} por ejercicio`);
  } else {
    if (compound !== 0) lines.push(`Compuestos ${formatDelta(compound)} por ejercicio`);
    if (others !== 0) lines.push(`Aislamientos ${formatDelta(others)} por ejercicio`);
  }
  return lines.length > 0 ? lines : ['Sin cambios'];
}

export function joinWithY(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`;
}

function formatDelta(delta: number): string {
  const n = Math.abs(delta);
  return `${delta < 0 ? '−' : '+'}${n} ${n === 1 ? 'serie' : 'series'}`;
}
