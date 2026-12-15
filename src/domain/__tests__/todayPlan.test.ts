import { getTodayPlan, type PlanContext } from '../todayPlan';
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

describe('getTodayPlan (regla 1)', () => {
  it('antes del programa: upper/lower normal y aviso de inicio', () => {
    // 15 dic 2026 es martes → Lower
    const plan = getTodayPlan('2026-12-15', ctx());
    expect(plan.phase).toBe('fuera');
    expect(plan.specialization).toEqual([]);
    expect(plan.gym?.routine.name).toBe('Lower');
    expect(plan.gym?.adjusted).toBe(false);
    expect(plan.gym?.exercises.map((e) => e.sets)).toEqual([4, 3, 4]);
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
    const plan = getTodayPlan('2027-01-11', ctx({ sessions }));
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
    const base = ctx({ physioOkCalves: true, sessions });

    const monday = getTodayPlan('2027-02-15', base);
    expect(monday.specialization.map((s) => [s.muscle, s.status])).toEqual([
      ['triceps', 'toca'],
      ['gemelos', 'descanso'],
    ]);
    // Lower del martes sin gemelos
    const tuesday = getTodayPlan('2027-02-16', base);
    expect(tuesday.specialization[1]).toMatchObject({ status: 'toca', letter: 'B' });
    expect(tuesday.gym?.exercises.map((e) => e.exercise.muscle)).toEqual(['piernas', 'piernas']);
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

  it('mantenimiento: Upper normal con tríceps a 3 y 1–2 RIR en los músculos del bloque', () => {
    // 8 feb 2027 es lunes
    const plan = getTodayPlan('2027-02-08', ctx());
    expect(plan.phase).toBe('mantenimiento');
    expect(plan.specialization).toEqual([]);
    const triceps = plan.gym?.exercises.find((e) => e.exercise.muscle === 'triceps');
    const biceps = plan.gym?.exercises.find((e) => e.exercise.muscle === 'biceps');
    expect(triceps?.sets).toBe(3);
    expect(biceps?.rirTarget).toEqual({ kind: 'reserve', min: 1, max: 2, noFailure: true });
    expect(triceps?.rirTarget).toBeNull();
  });

  it('plantilla vacía: avisa que hay que cargar los ejercicios', () => {
    const plan = getTodayPlan('2027-01-04', ctx({ routines: [{ ...UPPER, exercises: [] }] }));
    expect(plan.gym?.exercises).toEqual([]);
    expect(plan.notices.map((n) => n.code)).toContain('plantilla_vacia');
  });

  it('check de la mañana si ayer hubo dolor', () => {
    const sessions = [session('2027-01-03', [...sets(1, 5, 15, 2, 1), ...sets(5, 8, 12)])];
    expect(getTodayPlan('2027-01-04', ctx({ sessions })).pendingMorningChecks).toEqual(['hombro']);
  });
});
