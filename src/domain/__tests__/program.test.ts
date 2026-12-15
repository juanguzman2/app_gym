import { describeRirTarget, halveSets, MAINTENANCE_RIR, rirTargetForWeek, setsPerDayForWeek } from '../program';

describe('progresión semanal', () => {
  it('series por día: 2 / 3 / 4 / 4 / 4', () => {
    expect([1, 2, 3, 4, 5].map(setsPerDayForWeek)).toEqual([2, 3, 4, 4, 4]);
  });

  it('series por semana a diario: 14 / 21 / 28', () => {
    expect([1, 2, 3].map((w) => setsPerDayForWeek(w) * 7)).toEqual([14, 21, 28]);
  });

  it('RIR objetivo por semana', () => {
    expect(describeRirTarget(rirTargetForWeek(1, 'biceps'))).toBe('2–3 en reserva, nada al fallo');
    expect(describeRirTarget(rirTargetForWeek(2, 'biceps'))).toBe('Última serie al fallo');
    expect(describeRirTarget(rirTargetForWeek(3, 'biceps'))).toBe('La mayoría al fallo');
    expect(describeRirTarget(rirTargetForWeek(5, 'triceps'))).toBe('La mayoría al fallo');
  });

  it('gemelos: 1 en reserva en las semanas 3–5', () => {
    expect(describeRirTarget(rirTargetForWeek(3, 'gemelos'))).toBe('1 en reserva');
    expect(describeRirTarget(rirTargetForWeek(5, 'gemelos'))).toBe('1 en reserva');
    expect(describeRirTarget(rirTargetForWeek(1, 'gemelos'))).toBe('2–3 en reserva, nada al fallo');
  });

  it('mantenimiento: 1–2 en reserva', () => {
    expect(describeRirTarget(MAINTENANCE_RIR)).toBe('1–2 en reserva');
  });

  it('la mitad de series nunca baja de 1', () => {
    expect([2, 3, 4].map(halveSets)).toEqual([1, 1, 2]);
  });
});
