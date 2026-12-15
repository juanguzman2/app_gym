import { evaluateSoreness } from '../soreness';
import type { SessionSet } from '../types';

const set = (weightKg: number | null, reps: number): SessionSet => ({
  exerciseId: 5,
  setNumber: 1,
  weightKg,
  reps,
  rir: null,
  pain: null,
});

describe('evaluateSoreness (regla 8)', () => {
  const base = { muscle: 'biceps', severeSoreness: true, previousFirstSet: set(10, 12) };

  it('agujetas fuertes y tuvo que bajar el peso → 1–2 series ligeras', () => {
    const result = evaluateSoreness({ ...base, todayFirstSet: set(9, 12) });
    expect(result.lightDay).toBe(true);
    expect(result.message).toContain('solo 1–2 series ligeras de bíceps');
  });

  it('agujetas fuertes, mismo peso y menos reps → 1–2 series ligeras', () => {
    expect(evaluateSoreness({ ...base, todayFirstSet: set(10, 9) }).lightDay).toBe(true);
  });

  it('agujetas fuertes pero logró el peso → entrenamiento normal', () => {
    expect(evaluateSoreness({ ...base, todayFirstSet: set(10, 12) }).lightDay).toBe(false);
  });

  it('sin agujetas fuertes → entrenamiento normal', () => {
    expect(
      evaluateSoreness({ ...base, severeSoreness: false, todayFirstSet: set(8, 8) }).lightDay,
    ).toBe(false);
  });
});
