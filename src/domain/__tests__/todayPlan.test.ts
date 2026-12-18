import {
  describeDay,
  getTodayPlan,
  routineChoiceHint,
  specializationPlacement,
  type PlanContext,
} from '../todayPlan';
import type { Routine } from '../types';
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

describe('getTodayPlan (regla 1)', () => {
  it('antes del programa: la plantilla elegida sin cambios y aviso de inicio', () => {
    const plan = getTodayPlan('2026-12-15', ctx({ dayRoutines: [chose('2026-12-15', LOWER)] }));
    expect(plan.phase).toBe('fuera');
    expect(plan.specialization).toEqual([]);
    expect(plan.gym?.routine.name).toBe('Lower');
    expect(plan.gym?.adjusted).toBe(false);
    expect(plan.gym?.exercises.map((e) => e.sets)).toEqual([4, 3, 4, 3]);
    expect(plan.notices[0]?.message).toBe('El programa de especialización empieza el 3 ene 2027.');
  });

  it('día 1 del bloque 1 (domingo): especialización sin gym', () => {
    const plan = getTodayPlan('2027-01-03', ctx());
    expect(plan.phase).toBe('especializacion');
    expect(plan.block?.number).toBe(1);
    expect(plan.week).toBe(1);
    expect(plan.gym).toBeNull();
    expect(plan.specialization.map((s) => [s.muscle, s.status, s.letter, s.exercise?.id, s.sets])).toEqual([
      ['hombro_lateral', 'toca', 'A', 1, 2],
      ['biceps', 'toca', 'A', 5, 2],
    ]);
    expect(plan.specialization[0]?.rirTarget).toEqual({ kind: 'reserve', min: 2, max: 3, noFailure: true });
  });

  it('lunes de la semana 2: 3 series, rotación según sesiones hechas y Upper ajustado', () => {
    const sessions = [
      session('2027-01-03', [...sets(1, 5, 15), ...sets(5, 8, 12)]),
      session('2027-01-05', [...sets(2, 6, 18), ...sets(6, 15, 14)]),
    ];
    const plan = getTodayPlan('2027-01-11', ctx({ sessions, dayRoutines: [chose('2027-01-11', UPPER)] }));
    expect(plan.week).toBe(2);
    expect(plan.specialization.map((s) => [s.letter, s.sets])).toEqual([
      ['C', 3],
      ['C', 3],
    ]);
    expect(plan.gym?.routine.name).toBe('Upper');
    expect(plan.gym?.adjusted).toBe(true);
    expect(plan.gym?.exercises.map((e) => e.exercise.muscle)).not.toContain('biceps');
    expect(plan.gym?.exercises.map((e) => e.exercise.muscle)).not.toContain('hombro_lateral');
  });

  it('bloque 2 sin visto bueno del fisio: tríceps sí, gemelos bloqueados con aviso', () => {
    const plan = getTodayPlan('2027-02-14', ctx());
    const [triceps, calves] = plan.specialization;
    expect(triceps?.status).toBe('toca');
    expect(calves?.status).toBe('bloqueado');
    expect(plan.notices).toContainEqual(
      expect.objectContaining({
        code: 'gemelos_sin_fisio',
        message: 'Pide el visto bueno de tu fisio para empezar los gemelos',
        action: 'confirmar_fisio',
      }),
    );
  });

  it('bloque 2 con visto bueno: gemelos en días alternos', () => {
    const sessions = [session('2027-02-14', [...sets(9, 20, 12), ...sets(13, 40, 12)], { blockId: 2 })];
    const base = ctx({ physioOkCalves: true, sessions, dayRoutines: [chose('2027-02-16', LOWER)] });

    const monday = getTodayPlan('2027-02-15', base);
    expect(monday.specialization.map((s) => [s.muscle, s.status])).toEqual([
      ['triceps', 'toca'],
      ['gemelos', 'descanso'],
    ]);
    // Lower sin gemelos (los reemplaza la especialización)
    const tuesday = getTodayPlan('2027-02-16', base);
    expect(tuesday.specialization[1]).toMatchObject({ status: 'toca', letter: 'B' });
    expect(tuesday.gym?.exercises.map((e) => [e.exercise.muscle, e.sets])).toEqual([
      ['cuadriceps', 3],
      ['cuadriceps', 3],
      ['abdomen', 3],
    ]);
  });

  it('bloque 2 sin visto bueno: los gemelos del lower se quedan como en la rutina base (regla 7)', () => {
    const tuesday = getTodayPlan('2027-02-16', ctx({ dayRoutines: [chose('2027-02-16', LOWER)] }));
    expect(tuesday.gym?.exercises.map((e) => [e.exercise.muscle, e.sets])).toEqual([
      ['cuadriceps', 3],
      ['cuadriceps', 3],
      ['gemelos', 4],
      ['abdomen', 3],
    ]);
  });

  it('semana 3 de gemelos: 4 series a 1 en reserva', () => {
    const plan = getTodayPlan('2027-02-28', ctx({ physioOkCalves: true }));
    expect(plan.week).toBe(3);
    expect(plan.specialization[1]).toMatchObject({
      sets: 4,
      rirTarget: { kind: 'reserve', min: 1, max: 1, noFailure: true },
    });
  });

  it('después de dolor > 3: otro ejercicio y la mitad de series', () => {
    const sessions = [session('2027-01-17', [...sets(1, 5, 15), ...sets(5, 8, 12, 4, 5)])];
    const plan = getTodayPlan('2027-01-18', ctx({ sessions }));
    const biceps = plan.specialization[1];
    expect(biceps?.exercise?.id).not.toBe(5);
    expect(biceps?.sets).toBe(2);
    expect(plan.notices.map((n) => n.code)).toContain('dolor_ajuste');
  });

  it('fatiga: descanso del músculo al día siguiente', () => {
    const firstCycle = ['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'];
    const secondCycle = ['2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'];
    const sessions = [
      ...firstCycle.map((d, i) => session(d, sets(5 + i, 10, 12))),
      // C y D caen 2 reps frente a la vuelta anterior
      ...secondCycle.map((d, i) => session(d, sets(5 + i, 10, i >= 2 ? 10 : 12))),
    ];
    const plan = getTodayPlan('2027-01-11', ctx({ sessions }));
    expect(plan.specialization[1]?.status).toBe('descanso');
    expect(plan.notices).toContainEqual(
      expect.objectContaining({ code: 'fatiga_descanso', message: 'Descansa bíceps 1 día.' }),
    );
  });

  it('mantenimiento: la plantilla sin cambios y 1–2 RIR en los músculos del bloque', () => {
    const plan = getTodayPlan('2027-02-08', ctx({ dayRoutines: [chose('2027-02-08', UPPER)] }));
    expect(plan.phase).toBe('mantenimiento');
    expect(plan.specialization).toEqual([]);
    expect(plan.gym?.adjusted).toBe(false);
    expect(plan.gym?.exercises.map((e) => e.sets)).toEqual(UPPER.exercises.map((e) => e.targetSets));
    const triceps = plan.gym?.exercises.find((e) => e.exercise.muscle === 'triceps');
    const biceps = plan.gym?.exercises.find((e) => e.exercise.muscle === 'biceps');
    expect(biceps?.rirTarget).toEqual({ kind: 'reserve', min: 1, max: 2, noFailure: true });
    expect(triceps?.rirTarget).toBeNull();
  });

  it('plantilla vacía: avisa que hay que cargar los ejercicios', () => {
    const plan = getTodayPlan(
      '2027-01-04',
      ctx({ routines: [{ ...UPPER, exercises: [] }], dayRoutines: [chose('2027-01-04', UPPER)] }),
    );
    expect(plan.gym?.exercises).toEqual([]);
    expect(plan.notices.map((n) => n.code)).toContain('plantilla_vacia');
  });

  it('check de la mañana si ayer hubo dolor', () => {
    const sessions = [session('2027-01-03', [...sets(1, 5, 15, 2, 1), ...sets(5, 8, 12)])];
    expect(getTodayPlan('2027-01-04', ctx({ sessions })).pendingMorningChecks).toEqual(['hombro']);
  });
});

describe('días sin plantilla', () => {
  it('en un bloque son de solo especialización', () => {
    const wednesday = getTodayPlan('2027-01-06', ctx());
    expect(wednesday.dayKind).toBe('solo_especializacion');
    expect(wednesday.gym).toBeNull();
    expect(wednesday.specialization.map((s) => s.status)).toEqual(['toca', 'toca']);
    expect(describeDay(wednesday)).toBe('Solo especialización · 10–15 min');
    expect(describeDay(getTodayPlan('2027-01-09', ctx()))).toBe('Solo especialización, después de natación');
    expect(getTodayPlan('2027-01-10', ctx()).dayKind).toBe('solo_especializacion'); // domingo
  });

  it('con plantilla es día de gym; fuera de los bloques, descanso', () => {
    expect(getTodayPlan('2027-01-04', ctx({ dayRoutines: [chose('2027-01-04', UPPER)] })).dayKind).toBe('gym');
    expect(getTodayPlan('2027-02-10', ctx()).dayKind).toBe('descanso'); // miércoles de mantenimiento
    expect(describeDay(getTodayPlan('2027-02-10', ctx()))).toBeNull();
  });

  it('"Hoy entreno en casa": salta a la letra que se hace en casa (regla 2)', () => {
    const plan = getTodayPlan('2027-01-06', ctx({ atHomeDate: '2027-01-06' }));
    expect(plan.atHome).toBe(true);
    // Hombro lateral: A (polea) no → B (mancuernas); bíceps: A con banco sirve
    expect(plan.specialization.map((s) => [s.muscle, s.letter, s.exercise?.id])).toEqual([
      ['hombro_lateral', 'B', 2],
      ['biceps', 'A', 5],
    ]);
    expect(plan.specialization[0]?.reasons).toContain('Hoy en casa: variante que se hace con mancuernas.');
  });

  it('en casa con tríceps: solo las flexiones cerradas (D)', () => {
    const plan = getTodayPlan('2027-02-17', ctx({ atHomeDate: '2027-02-17' }));
    expect(plan.specialization[0]).toMatchObject({ muscle: 'triceps', letter: 'D', status: 'toca' });
  });

  it('en casa sin ninguna letra que se pueda: avisa', () => {
    const exercises = EXERCISES.map((e) => (e.id === 12 ? { ...e, homeOk: 'no' as const } : e));
    const plan = getTodayPlan('2027-02-17', ctx({ exercises, atHomeDate: '2027-02-17' }));
    expect(plan.specialization[0]?.status).toBe('bloqueado');
    expect(plan.notices.map((n) => n.code)).toContain('sin_variante_casa');
  });

  it('"en casa" solo vale ese día y no en días de gym', () => {
    expect(getTodayPlan('2027-01-09', ctx({ atHomeDate: '2027-01-06' })).atHome).toBe(false);
    expect(
      getTodayPlan('2027-01-04', ctx({ atHomeDate: '2027-01-04', dayRoutines: [chose('2027-01-04', UPPER)] })).atHome,
    ).toBe(false);
  });
});

describe('plantilla del día: la elige Juan', () => {
  const UPPER_B: Routine = { ...UPPER, id: 3, name: 'Upper B' };
  const LOWER_B: Routine = { ...LOWER, id: 4, name: 'Lower B' };
  const four = [UPPER, LOWER, UPPER_B, LOWER_B];

  it('sin elegir no hay plantilla, ni siquiera un lunes', () => {
    const monday = getTodayPlan('2027-01-04', ctx());
    expect(monday.gym).toBeNull();
    expect(monday.dayKind).toBe('solo_especializacion');
    expect(monday.routineChoice.chosen).toBeNull();
    expect(getTodayPlan('2026-12-14', ctx()).dayKind).toBe('descanso'); // lunes antes del programa
  });

  it('cualquier plantilla, cualquier día', () => {
    const wednesday = getTodayPlan('2027-01-06', ctx({ dayRoutines: [chose('2027-01-06', LOWER)] }));
    expect(wednesday.dayKind).toBe('gym');
    expect(wednesday.routineChoice.chosen?.name).toBe('Lower');
    expect(wednesday.gym?.routine.name).toBe('Lower');
    expect(wednesday.gym?.adjusted).toBe(true);
    // La elección es solo de ese día
    expect(getTodayPlan('2027-01-07', ctx({ dayRoutines: [chose('2027-01-06', LOWER)] })).gym).toBeNull();
  });

  it('sugiere la que sigue en el orden después de la última elegida', () => {
    const plan = (date: string, dayRoutines = [chose('2027-01-04', UPPER)]) =>
      getTodayPlan(date, ctx({ routines: four, dayRoutines }));
    expect(plan('2027-01-05').routineChoice.suggested?.name).toBe('Lower');
    // Sin historial, la primera
    expect(plan('2027-01-04', []).routineChoice.suggested?.name).toBe('Upper');
    // Después de Lower B vuelve a Upper (A), aunque haya pasado una semana
    expect(plan('2027-01-15', [chose('2027-01-04', UPPER), chose('2027-01-08', LOWER_B)]).routineChoice.suggested?.name).toBe(
      'Upper',
    );
    // Lo elegido hoy o después no cuenta para la sugerencia de hoy
    expect(plan('2027-01-04', [chose('2027-01-04', UPPER_B)]).routineChoice.suggested?.name).toBe('Upper');
  });

  it('una plantilla que ya no existe no cuenta', () => {
    const plan = getTodayPlan('2027-01-05', ctx({ dayRoutines: [{ date: '2027-01-05', routineId: 99 }] }));
    expect(plan.routineChoice.chosen).toBeNull();
    expect(plan.gym).toBeNull();
  });

  it('texto del selector', () => {
    const chosen = getTodayPlan('2027-01-04', ctx({ dayRoutines: [chose('2027-01-04', UPPER)] }));
    expect(routineChoiceHint(chosen)).toBe('Hoy haces Upper. Toca otra para cambiarla o la misma para quitarla.');
    const inBlock = getTodayPlan('2027-01-05', ctx({ dayRoutines: [chose('2027-01-04', UPPER)] }));
    expect(routineChoiceHint(inBlock)).toBe('Sin plantilla: hoy solo especialización. En el orden sigue Lower.');
    expect(routineChoiceHint(getTodayPlan('2026-12-14', ctx()))).toBe('Sin plantilla hoy. En el orden sigue Upper.');
  });
});

describe('orden dentro de la sesión', () => {
  it('bíceps y tríceps al final en upper; hombro lateral y gemelos al inicio', () => {
    expect(specializationPlacement('biceps', UPPER)).toBe('final');
    expect(specializationPlacement('triceps', UPPER)).toBe('final');
    expect(specializationPlacement('hombro_lateral', UPPER)).toBe('inicio');
    expect(specializationPlacement('gemelos', LOWER)).toBe('inicio');
    expect(specializationPlacement('biceps', LOWER)).toBe('inicio');
    expect(specializationPlacement('biceps', null)).toBe('inicio');
  });
});
