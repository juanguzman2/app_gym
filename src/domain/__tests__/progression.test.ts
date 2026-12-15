import { suggestNextWeight, suggestStartingWeight } from '../progression';
import type { Exercise } from '../types';
import { EXERCISES, session, type SetSpec } from './fixtures';

const byId = (id: number) => EXERCISES.find((e) => e.id === id) as Exercise;
const cableLateral = byId(1); // 12–15, +2.5
const inclineCurl = byId(5); // 10–12, +1
const closePushups = byId(12); // peso corporal

describe('suggestStartingWeight (regla 3)', () => {
  it('sin historial no sugiere número', () => {
    expect(suggestStartingWeight(inclineCurl)).toEqual({
      kind: 'elegir',
      message:
        'Elige un peso con el que llegues a 10 reps dejando 2–3 en reserva. Mejor quedarte corto que pasarte.',
    });
  });

  it('peso corporal', () => {
    expect(suggestStartingWeight(closePushups).kind).toBe('peso_corporal');
  });
});

describe('suggestNextWeight (regla 4)', () => {
  const run = (exercise: Exercise, specs: SetSpec[], blockWeek: number | null = 2) =>
    suggestNextWeight({
      exercise,
      sessions: [session('2027-01-10', specs)],
      date: '2027-01-14',
      blockWeek,
    });

  it('sin historial → mensaje de peso inicial', () => {
    const s = suggestNextWeight({ exercise: inclineCurl, sessions: [], date: '2027-01-03', blockWeek: 1 });
    expect(s.kind).toBe('sin_historial');
  });

  it('todas las series en rep_max → sube el incremento', () => {
    const s = run(inclineCurl, [
      [5, 10, 12],
      [5, 10, 12],
      [5, 10, 13],
    ]);
    expect(s).toMatchObject({ kind: 'subir', weightKg: 11 });
  });

  it('polea: sube 2,5 kg', () => {
    const s = run(cableLateral, [
      [1, 7.5, 15],
      [1, 7.5, 15],
    ]);
    expect(s).toMatchObject({ kind: 'subir', weightKg: 10 });
    if (s.kind === 'subir') expect(s.message).toContain('10 kg');
  });

  it('no sube si una sola serie se quedó corta de rep_max', () => {
    const s = run(inclineCurl, [
      [5, 10, 12],
      [5, 10, 11],
    ]);
    expect(s).toMatchObject({ kind: 'mantener', weightKg: 10 });
  });

  it('nunca sube en la semana 1 del bloque', () => {
    const s = run(
      inclineCurl,
      [
        [5, 10, 12],
        [5, 10, 12],
      ],
      1,
    );
    expect(s).toMatchObject({ kind: 'mantener', weightKg: 10 });
  });

  it('serie 1 por debajo de rep_min → baja 5–10 % redondeado al incremento', () => {
    const dumbbell = run(inclineCurl, [
      [5, 12, 8],
      [5, 12, 9],
    ]);
    expect(dumbbell).toMatchObject({ kind: 'bajar', weightKg: 11 });

    const cable = run(cableLateral, [
      [1, 40, 10],
      [1, 40, 12],
    ]);
    // 40 × 0,95 = 38 → múltiplo de 2,5 por debajo: 37,5
    expect(cable).toMatchObject({ kind: 'bajar', weightKg: 37.5 });
  });

  it('en otro caso → mismo peso para sumar repeticiones', () => {
    const s = run(inclineCurl, [
      [5, 10, 11],
      [5, 10, 9],
    ]);
    expect(s).toMatchObject({ kind: 'mantener', weightKg: 10 });
    if (s.kind === 'mantener') expect(s.message).toContain('sumar repeticiones');
  });

  it('usa la última vez que se hizo ese ejercicio', () => {
    const s = suggestNextWeight({
      exercise: inclineCurl,
      sessions: [
        session('2027-01-03', [[5, 8, 12], [5, 8, 12]]),
        session('2027-01-07', [[5, 9, 10], [5, 9, 10]]),
        session('2027-01-08', [[6, 20, 15]]),
      ],
      date: '2027-01-11',
      blockWeek: 2,
    });
    expect(s).toMatchObject({ kind: 'mantener', weightKg: 9 });
  });

  it('peso corporal → sin sugerencia de peso', () => {
    expect(run(closePushups, [[12, null, 15]]).kind).toBe('peso_corporal');
  });
});
