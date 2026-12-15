import { applyRoutineAdjustment, NO_ADJUSTMENT } from '../routineAdjustments';
import { indexExercises } from '../sessions';
import { BLOCK_1, BLOCK_2, EXERCISES, LOWER, UPPER } from './fixtures';
import type { PlannedExercise } from '../routineAdjustments';

const exercisesById = indexExercises(EXERCISES);

/** Series totales por músculo. */
function setsByMuscle(planned: PlannedExercise[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of planned) out[p.exercise.muscle] = (out[p.exercise.muscle] ?? 0) + p.sets;
  return out;
}

describe('plantilla sin ajustes', () => {
  it('upper: pecho 7, espalda 7, hombro 7, bíceps 3, tríceps 1', () => {
    const plan = setsByMuscle(applyRoutineAdjustment(UPPER, NO_ADJUSTMENT, exercisesById));
    expect(plan).toEqual({ pecho: 7, espalda: 7, hombro: 4, hombro_lateral: 3, biceps: 3, triceps: 1 });
  });
});

describe('bloques de hombro lateral + bíceps (1 y 3)', () => {
  const adj = BLOCK_1.routineAdjustments.specialization;

  it('upper: sin curl ni elevación lateral, se deja el press, pecho y espalda 7 → 5', () => {
    const plan = setsByMuscle(applyRoutineAdjustment(UPPER, adj.upper, exercisesById));
    expect(plan).toEqual({ pecho: 5, espalda: 5, hombro: 4, triceps: 1 });
  });

  it('lower: −1 serie por ejercicio', () => {
    const plan = applyRoutineAdjustment(LOWER, adj.lower, exercisesById);
    expect(plan.map((p) => p.sets)).toEqual([3, 2, 3]);
  });
});

describe('bloques de tríceps + gemelos (2 y 4)', () => {
  const adj = BLOCK_2.routineAdjustments.specialization;

  it('upper: sin tríceps, el resto −1 serie por ejercicio', () => {
    const plan = setsByMuscle(applyRoutineAdjustment(UPPER, adj.upper, exercisesById));
    expect(plan).toEqual({ pecho: 5, espalda: 5, hombro: 3, hombro_lateral: 2, biceps: 2 });
  });

  it('lower: sin gemelos, el resto −1 serie por ejercicio', () => {
    const plan = applyRoutineAdjustment(LOWER, adj.lower, exercisesById);
    expect(plan.map((p) => [p.exercise.muscle, p.sets])).toEqual([
      ['piernas', 3],
      ['piernas', 2],
    ]);
  });
});

describe('mantenimiento', () => {
  it('upper normal con tríceps a 3 series', () => {
    const plan = setsByMuscle(
      applyRoutineAdjustment(UPPER, BLOCK_1.routineAdjustments.maintenance.upper, exercisesById),
    );
    expect(plan).toEqual({ pecho: 7, espalda: 7, hombro: 4, hombro_lateral: 3, biceps: 3, triceps: 3 });
  });

  it('lower normal', () => {
    const plan = applyRoutineAdjustment(LOWER, BLOCK_2.routineAdjustments.maintenance.lower, exercisesById);
    expect(plan.map((p) => p.sets)).toEqual([4, 3, 4]);
  });
});

it('nunca baja de 1 serie un ejercicio que no se quita', () => {
  const routine = { ...LOWER, exercises: [{ exerciseId: 30, sortOrder: 1, targetSets: 1 }] };
  const plan = applyRoutineAdjustment(routine, BLOCK_2.routineAdjustments.specialization.lower, exercisesById);
  expect(plan[0]?.sets).toBe(1);
});
