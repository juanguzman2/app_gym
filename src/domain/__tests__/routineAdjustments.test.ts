import { muscleLabel } from '../muscles';
import {
  applyRoutineAdjustment,
  describeRoutineAdjustment,
  gymAdjustment,
  hasAdjustment,
  NO_ADJUSTMENT,
  routinePhaseTable,
  setsByMuscle as summarize,
} from '../routineAdjustments';
import { indexExercises } from '../sessions';
import { BLOCK_1, BLOCK_2, BLOCKS, EXERCISES, LOWER, UPPER } from './fixtures';

const exercisesById = indexExercises(EXERCISES);

/** [músculo, series] en el orden de la plantilla. */
function plan(routine = UPPER, adjustment = NO_ADJUSTMENT) {
  return applyRoutineAdjustment(routine, adjustment, exercisesById).map((p) => [p.exercise.muscle, p.sets]);
}

describe('plantilla sin ajustes', () => {
  it('upper tal cual', () => {
    expect(plan()).toEqual([
      ['pecho', 4],
      ['pecho', 3],
      ['espalda', 4],
      ['espalda', 3],
      ['hombro', 4],
      ['hombro_lateral', 3],
      ['biceps', 3],
      ['triceps', 1],
    ]);
  });
});

describe('especialización: se quitan los músculos del bloque, los compuestos −1 y el resto igual', () => {
  it('bloques de hombro lateral + bíceps (E1): upper', () => {
    expect(plan(UPPER, BLOCK_1.routineAdjustments.specialization.upper)).toEqual([
      ['pecho', 3], // compuesto
      ['pecho', 3],
      ['espalda', 3], // compuesto
      ['espalda', 3],
      ['hombro', 3], // compuesto (press): se deja
      ['triceps', 1],
    ]);
  });

  it('bloques de hombro lateral + bíceps (E1): lower', () => {
    expect(plan(LOWER, BLOCK_1.routineAdjustments.specialization.lower)).toEqual([
      ['cuadriceps', 3], // compuesto
      ['cuadriceps', 3],
      ['gemelos', 4],
      ['abdomen', 3],
    ]);
  });

  it('bloques de tríceps + gemelos (E2): upper sin tríceps, lower sin gemelos', () => {
    expect(plan(UPPER, BLOCK_2.routineAdjustments.specialization.upper)).toEqual([
      ['pecho', 3],
      ['pecho', 3],
      ['espalda', 3],
      ['espalda', 3],
      ['hombro', 3],
      ['hombro_lateral', 3],
      ['biceps', 3],
    ]);
    expect(plan(LOWER, BLOCK_2.routineAdjustments.specialization.lower)).toEqual([
      ['cuadriceps', 3],
      ['cuadriceps', 3],
      ['abdomen', 3],
    ]);
  });
});

it('mantenimiento: la rutina base sin cambios', () => {
  expect(hasAdjustment(BLOCK_1.routineAdjustments.maintenance.upper)).toBe(false);
  expect(plan(UPPER, BLOCK_1.routineAdjustments.maintenance.upper)).toEqual(plan());
  expect(plan(LOWER, BLOCK_2.routineAdjustments.maintenance.lower)).toEqual(plan(LOWER));
});

it('nunca baja de 1 serie un ejercicio que no se quita', () => {
  const routine = {
    ...LOWER,
    exercises: [{ id: 99, exerciseId: 30, sortOrder: 1, targetSets: 1, repMin: null, repMax: null, note: null }],
  };
  expect(plan(routine, BLOCK_2.routineAdjustments.specialization.lower)).toEqual([['cuadriceps', 1]]);
});

it('usa las reps y la nota de la plantilla si las tiene', () => {
  const routine = {
    ...UPPER,
    exercises: [{ id: 1, exerciseId: 25, sortOrder: 1, targetSets: 3, repMin: 15, repMax: 20, note: 'Más reps' }],
  };
  const [lateral] = applyRoutineAdjustment(routine, NO_ADJUSTMENT, exercisesById);
  expect([lateral?.exercise.repMin, lateral?.exercise.repMax, lateral?.note]).toEqual([15, 20, 'Más reps']);
  expect(exercisesById.get(25)?.repMin).toBe(12); // el ejercicio no cambia
});

describe('gymAdjustment (regla 7)', () => {
  it('sin visto bueno del fisio, los gemelos del lower no se quitan en E2', () => {
    const adj = gymAdjustment({ phase: 'especializacion', block: BLOCK_2, kind: 'lower', physioOkCalves: false });
    expect(adj.removeMuscles).toEqual(['triceps']);
    const withPhysio = gymAdjustment({ phase: 'especializacion', block: BLOCK_2, kind: 'lower', physioOkCalves: true });
    expect(withPhysio.removeMuscles).toEqual(['triceps', 'gemelos']);
  });

  it('fuera del programa no hay ajuste', () => {
    expect(gymAdjustment({ phase: 'fuera', block: null, kind: 'upper', physioOkCalves: true })).toBe(NO_ADJUSTMENT);
  });
});

describe('routinePhaseTable (Programa: cómo queda cada sesión en cada fase)', () => {
  it('columnas M, E1 (bloques 1 y 3) y E2 (bloques 2 y 4); — = se quita', () => {
    const table = routinePhaseTable({ routine: UPPER, blocks: BLOCKS, exercisesById, physioOkCalves: true });
    expect(table.columns.map((c) => [c.key, c.muscles, c.blockNumbers])).toEqual([
      ['M', [], []],
      ['E1', ['hombro_lateral', 'biceps'], [1, 3]],
      ['E2', ['triceps', 'gemelos'], [2, 4]],
    ]);
    expect(table.rows.map((r) => r.sets)).toEqual([
      [4, 3, 3],
      [3, 3, 3],
      [4, 3, 3],
      [3, 3, 3],
      [4, 3, 3],
      [3, null, 3],
      [3, null, 3],
      [1, 1, null],
    ]);
  });

  it('lower sin visto bueno del fisio: gemelos igual en E2', () => {
    const rows = (physioOkCalves: boolean) =>
      routinePhaseTable({ routine: LOWER, blocks: BLOCKS, exercisesById, physioOkCalves }).rows.map((r) => r.sets);
    expect(rows(true)[2]).toEqual([4, 4, null]);
    expect(rows(false)[2]).toEqual([4, 4, 4]);
  });
});

describe('describeRoutineAdjustment (para la línea de tiempo del Programa)', () => {
  const label = (m: string) => muscleLabel(m);

  it('especialización', () => {
    expect(describeRoutineAdjustment(BLOCK_1.routineAdjustments.specialization.upper, label)).toEqual([
      'Sin hombro lateral y bíceps',
      'Compuestos −1 serie por ejercicio',
    ]);
  });

  it('mantenimiento, sin ajuste y ajustes viejos', () => {
    expect(describeRoutineAdjustment(BLOCK_2.routineAdjustments.maintenance.upper, label)).toEqual(['Sin cambios']);
    expect(describeRoutineAdjustment({ ...NO_ADJUSTMENT, setDeltaCompound: -2, setDeltaOthers: -2 }, label)).toEqual([
      'Todo −2 series por ejercicio',
    ]);
    expect(
      describeRoutineAdjustment({ ...NO_ADJUSTMENT, setOverrideByMuscle: { triceps: 3 }, setDeltaOthers: -1 }, label),
    ).toEqual(['Tríceps a 3 series', 'Aislamientos −1 serie por ejercicio']);
  });
});

describe('setsByMuscle (resumen de la plantilla)', () => {
  it('suma las series por músculo en el orden de la plantilla', () => {
    expect(summarize(applyRoutineAdjustment(LOWER, NO_ADJUSTMENT, exercisesById))).toEqual([
      { muscle: 'cuadriceps', sets: 7 },
      { muscle: 'gemelos', sets: 4 },
      { muscle: 'abdomen', sets: 3 },
    ]);
  });
});
