import { getTodayPlan, type PlanContext } from '../todayPlan';
import { buildWorkout, defaultWeightForNextSet, describeSuggestion, painWarning } from '../workout';
import { BLOCKS, chose, EXERCISES, LOWER, ROTATION, session, sets, UPPER } from './fixtures';

function ctx(overrides: Partial<PlanContext> = {}): PlanContext {
  return {
    blocks: BLOCKS,
    rotation: ROTATION,
    exercises: EXERCISES,
    routines: [UPPER, LOWER],
    sessions: [],
    morningChecks: [],
    physioOkCalves: false,
    atHomeDate: null,
    dayRoutines: [],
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

  it('lunes de la semana 2: hombro lateral antes del Upper, bíceps después, y progresión desde la vez anterior', () => {
    const sessions = [
      session('2027-01-03', [...sets(1, 5, 15), ...sets(5, 8, 12)]),
      session('2027-01-05', [...sets(2, 6, 18), ...sets(6, 15, 14)]),
      session('2027-01-04', [...sets(20, 60, 10, 4)], { type: 'upper' }),
    ];
    const plan = getTodayPlan('2027-01-11', ctx({ sessions, dayRoutines: [chose('2027-01-11', UPPER)] }));
    const sections = buildWorkout(plan, sessions);
    expect(sections.map((s) => [s.key, s.title])).toEqual([
      ['especializacion', 'Especialización · semana 2 · antes de Upper'],
      ['gym', 'Upper'],
      ['especializacion_final', 'Especialización · semana 2 · después de Upper'],
    ]);
    expect(sections[0]?.exercises.map((e) => e.muscle)).toEqual(['hombro_lateral']);
    expect(sections[2]?.exercises.map((e) => [e.muscle, e.allowsSoreness])).toEqual([['biceps', true]]);
    expect(sections[2]?.sessionType).toBe('especializacion');

    const gym = sections[1]!;
    expect(gym.title).toBe('Upper');
    expect(gym.sessionType).toBe('upper');
    expect(gym.exercises.every((e) => !e.allowsSoreness && e.letter === null)).toBe(true);
    const bench = gym.exercises.find((e) => e.exercise.id === 20)!;
    // Compuesto: 4 → 3 series en el bloque 1; todas las series llegaron a 10 = rep_max → subir.
    expect(bench.targetSets).toBe(3);
    // Aislamiento de otro músculo: igual
    expect(gym.exercises.find((e) => e.exercise.id === 21)?.targetSets).toBe(3);
    expect(bench.suggestion).toMatchObject({ kind: 'subir', weightKg: 62.5 });
  });

  it('con Lower: la especialización va toda en una sección antes', () => {
    const plan = getTodayPlan('2027-01-05', ctx({ dayRoutines: [chose('2027-01-05', LOWER)] }));
    expect(buildWorkout(plan, []).map((s) => s.key)).toEqual(['especializacion', 'gym']);
  });

  it('miércoles en casa: la sección lo anota y la nota de la plantilla llega a Entrenar', () => {
    const plan = getTodayPlan('2027-01-06', ctx({ atHomeDate: '2027-01-06' }));
    const sections = buildWorkout(plan, []);
    expect(sections.map((s) => [s.key, s.atHome])).toEqual([['especializacion', true]]);

    const withNote = {
      ...UPPER,
      exercises: UPPER.exercises.map((e, i) => (i === 0 ? { ...e, note: 'Compuesto, descanso 2–3 min' } : e)),
    };
    const monday = buildWorkout(
      getTodayPlan('2027-02-08', ctx({ routines: [withNote, LOWER], dayRoutines: [chose('2027-02-08', withNote)] })),
      [],
    );
    expect(monday[0]?.exercises[0]?.note).toBe('Compuesto, descanso 2–3 min');
    expect(monday[0]?.atHome).toBe(false);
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
    const plan = getTodayPlan('2027-01-07', ctx({ sessions, dayRoutines: [chose('2027-01-07', UPPER)] }));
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
