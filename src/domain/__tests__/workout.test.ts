import { getTodayPlan, type PlanContext } from '../todayPlan';
import { buildWorkout, defaultWeightForNextSet, describeSuggestion, painWarning } from '../workout';
import { BLOCKS, EXERCISES, LOWER, ROTATION, session, sets, UPPER } from './fixtures';

function ctx(overrides: Partial<PlanContext> = {}): PlanContext {
  return {
    blocks: BLOCKS,
    rotation: ROTATION,
    exercises: EXERCISES,
    routines: [UPPER, LOWER],
    sessions: [],
    morningChecks: [],
    physioOkCalves: false,
    ...overrides,
  };
}

describe('buildWorkout', () => {
  it('domingo del bloque 1: solo especialización, con sugerencia de peso', () => {
    const plan = getTodayPlan('2027-01-03', ctx());
    const sections = buildWorkout(plan, []);
    expect(sections.map((s) => [s.key, s.sessionType, s.blockId])).toEqual([['especializacion', 'especializacion', 1]]);
    const [lateral, biceps] = sections[0]?.exercises ?? [];
    expect([lateral?.exercise.id, lateral?.letter, lateral?.targetSets, lateral?.allowsSoreness]).toEqual([1, 'A', 2, true]);
    expect(biceps?.exercise.id).toBe(5);
    expect(lateral?.suggestion.kind).toBe('sin_historial');
    expect(describeSuggestion(lateral!.suggestion)).toContain('Elige un peso con el que llegues a 12 reps');
  });

  it('lunes de la semana 2: especialización + Upper ajustado, y progresión desde la vez anterior', () => {
    const sessions = [
      session('2027-01-03', [...sets(1, 5, 15), ...sets(5, 8, 12)]),
      session('2027-01-05', [...sets(2, 6, 18), ...sets(6, 15, 14)]),
      session('2027-01-04', [...sets(20, 60, 10, 4)], { type: 'upper' }),
    ];
    const plan = getTodayPlan('2027-01-11', ctx({ sessions }));
    const sections = buildWorkout(plan, sessions);
    expect(sections.map((s) => s.key)).toEqual(['especializacion', 'gym']);

    const gym = sections[1]!;
    expect(gym.title).toBe('Upper');
    expect(gym.sessionType).toBe('upper');
    expect(gym.exercises.every((e) => !e.allowsSoreness && e.letter === null)).toBe(true);
    const bench = gym.exercises.find((e) => e.exercise.id === 20)!;
    // Pecho 4 → 3 series en el bloque 1; todas las series llegaron a 10 = rep_max → subir.
    expect(bench.targetSets).toBe(3);
    expect(bench.suggestion).toMatchObject({ kind: 'subir', weightKg: 62.5 });
  });

  it('día de descanso fuera del programa: nada que entrenar', () => {
    // 19 dic 2026 es sábado
    expect(buildWorkout(getTodayPlan('2026-12-19', ctx()), [])).toEqual([]);
  });
});

describe('defaultWeightForNextSet', () => {
  const keep = { kind: 'mantener' as const, weightKg: 10, message: '', lastSets: [] };

  it('usa la última serie de hoy si ya hay una', () => {
    expect(defaultWeightForNextSet(keep, [{ weightKg: 12.5 }])).toBe(12.5);
  });

  it('si no, el peso sugerido', () => {
    expect(defaultWeightForNextSet(keep, [])).toBe(10);
  });

  it('sin historial no inventa un número', () => {
    const none = {
      kind: 'sin_historial' as const,
      starting: { kind: 'elegir' as const, message: '' },
      lastSets: [] as [],
    };
    expect(defaultWeightForNextSet(none, [])).toBeNull();
  });
});

describe('previous (la vez anterior)', () => {
  it('trae la última sesión del ejercicio antes de hoy', () => {
    const sessions = [
      session('2026-12-28', [...sets(20, 60, 9)], { type: 'upper', blockId: null }),
      session('2027-01-04', [...sets(20, 60, 10, 2, 3)], { type: 'upper' }),
      session('2027-01-07', [...sets(20, 62.5, 8)], { type: 'upper' }), // hoy: no cuenta
    ];
    // Jueves 7 ene 2027 → Upper
    const plan = getTodayPlan('2027-01-07', ctx({ sessions }));
    const bench = buildWorkout(plan, sessions)
      .find((s) => s.key === 'gym')
      ?.exercises.find((e) => e.exercise.id === 20);
    expect(bench?.previous?.date).toBe('2027-01-04');
    expect(bench?.previous?.sets.map((s) => s.reps)).toEqual([10, 10]);
  });

  it('sin historial: null', () => {
    const section = buildWorkout(getTodayPlan('2027-01-03', ctx()), [])[0];
    expect(section?.exercises.every((e) => e.previous === null)).toBe(true);
  });
});

describe('painWarning (reglas 6 y 7)', () => {
  it('hasta 3/10 no avisa', () => {
    expect(painWarning({ muscle: 'biceps', pain: 3, specialization: true })).toBeNull();
    expect(painWarning({ muscle: 'biceps', pain: null, specialization: true })).toBeNull();
  });

  it('más de 3/10 en especialización: otro ejercicio y mitad de series', () => {
    expect(painWarning({ muscle: 'biceps', pain: 4, specialization: true })).toBe(
      'Dolor de 4/10 (más de 3): la próxima sesión de bíceps usará otro ejercicio y la mitad de series.',
    );
  });

  it('gemelos: se quitan del bloque y fisio', () => {
    expect(painWarning({ muscle: 'gemelos', pain: 5, specialization: true })).toBe(
      'Dolor de 5/10 en gemelos: se quitan del bloque. Coméntaselo a tu fisio.',
    );
  });

  it('upper/lower: el motor no lo vigila', () => {
    expect(painWarning({ muscle: 'pecho', pain: 6, specialization: false })).toBeNull();
  });
});
