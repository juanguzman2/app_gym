import { createTestDb } from '../../db/__tests__/testDb';
import { migrateDbIfNeeded } from '../../db/database';
import { getTodayPlan } from '../../domain/todayPlan';
import { advanceBlockMaintenance, listBlocks } from '../blockRepository';
import {
  createExercise,
  getExercise,
  getLoadIncrements,
  listExercises,
  setLoadIncrement,
  updateExercise,
} from '../exerciseRepository';
import { addMeasurement, deleteMeasurement, listMeasurements } from '../measurementRepository';
import { loadPlanContext, loadRoutines, loadSessions } from '../planRepository';
import {
  addRoutineExercise,
  moveRoutineExercise,
  removeRoutineExercise,
  replaceRoutineExercise,
  setRotationExercise,
  setRoutineExerciseDetails,
  setRoutineExerciseSets,
  setRoutineWeekdays,
} from '../routineRepository';
import { setAtHome } from '../settingsRepository';
import { deleteSet, loadSetsForDate, loadSorenessForDate, saveSet, setSoreness } from '../sessionRepository';

const bench = {
  name: 'Press banca',
  muscle: 'pecho',
  equipment: 'barra' as const,
  repMin: 6,
  repMax: 10,
  loadIncrementKg: 2.5,
  isBodyweight: false,
  isCompound: true,
  homeOk: 'no' as const,
  techniqueNote: null,
};

describe('edición con la base real', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(async () => {
    db = createTestDb();
    await migrateDbIfNeeded(db);
  });
  afterEach(() => db.close());

  /** Upper A sin los ejercicios de la rutina base, para probar desde cero. */
  async function emptyUpperA() {
    const upper = (await loadRoutines(db)).find((r) => r.name === 'Upper A')!;
    for (const e of upper.exercises) await removeRoutineExercise(db, e.id);
    return upper.id;
  }

  it('crea y edita ejercicios', async () => {
    const id = await createExercise(db, bench);
    await updateExercise(db, id, { ...bench, name: 'Press banca plano', techniqueNote: 'Escápulas atrás' });
    expect(await getExercise(db, id)).toMatchObject({ id, name: 'Press banca plano', techniqueNote: 'Escápulas atrás' });
    expect((await listExercises(db)).length).toBe(46); // 16 de la rotación + 29 de la rutina base + este
  });

  it('plantilla: agregar, series, reordenar, quitar y días', async () => {
    const routineId = await emptyUpperA();
    const a = await createExercise(db, bench);
    const b = await createExercise(db, { ...bench, name: 'Remo con barra', muscle: 'espalda' });
    const c = await createExercise(db, { ...bench, name: 'Press militar', muscle: 'hombro' });
    const ia = await addRoutineExercise(db, routineId, a, 4);
    const ib = await addRoutineExercise(db, routineId, b, 3);
    await addRoutineExercise(db, routineId, c, 4);

    await setRoutineExerciseSets(db, ib, 4);
    await moveRoutineExercise(db, ib, -1);
    await moveRoutineExercise(db, ib, -1); // ya es el primero: no cambia
    await removeRoutineExercise(db, ia);
    await setRoutineWeekdays(db, routineId, [4, 1, 4, 9]);

    const upper = (await loadRoutines(db)).find((r) => r.id === routineId)!;
    expect(upper.weekdays).toEqual([1, 4]);
    expect(upper.exercises.map((e) => [e.exerciseId, e.targetSets])).toEqual([
      [b, 4],
      [c, 4],
    ]);
    await expect(setRoutineExerciseSets(db, ib, 0)).rejects.toThrow();
  });

  it('la plantilla editada aparece en el plan con los ajustes del bloque', async () => {
    const routineId = await emptyUpperA();
    const a = await createExercise(db, bench);
    await addRoutineExercise(db, routineId, a, 4);
    // Lunes 4 ene 2027, bloque 1: compuesto 4 → 3 series
    const plan = getTodayPlan('2027-01-04', await loadPlanContext(db));
    expect(plan.gym?.exercises.map((e) => [e.exercise.name, e.sets])).toEqual([['Press banca', 3]]);
  });

  it('reps y nota por plantilla: se guardan y el plan las usa', async () => {
    const upper = (await loadRoutines(db)).find((r) => r.name === 'Upper A')!;
    const first = upper.exercises[0]!;
    await setRoutineExerciseDetails(db, first.id, { repMin: 5, repMax: 6, note: 'Pausa abajo' });
    const plan = getTodayPlan('2027-02-08', await loadPlanContext(db)); // lunes de mantenimiento
    const bench = plan.gym?.exercises[0];
    expect([bench?.exercise.name, bench?.exercise.repMin, bench?.exercise.repMax, bench?.note]).toEqual([
      'Press banca',
      5,
      6,
      'Pausa abajo',
    ]);
    // Cambiar el ejercicio vuelve a sus reps
    const other = (await listExercises(db)).find((e) => e.name === 'Dominadas')!;
    await replaceRoutineExercise(db, first.id, other.id);
    const entry = (await loadRoutines(db)).find((r) => r.id === upper.id)!.exercises[0]!;
    expect([entry.repMin, entry.repMax, entry.note]).toEqual([null, null, 'Pausa abajo']);
  });

  it('en casa: se guarda por día y la serie lo anota en la sesión', async () => {
    await setAtHome(db, '2027-01-06', true);
    expect(getTodayPlan('2027-01-06', await loadPlanContext(db)).atHome).toBe(true);
    expect(getTodayPlan('2027-01-09', await loadPlanContext(db)).atHome).toBe(false); // otro día
    const curl = (await listExercises(db)).find((e) => e.name === 'Curl martillo')!;
    await saveSet(db, {
      date: '2027-01-06',
      type: 'especializacion',
      blockId: 1,
      exerciseId: curl.id,
      atHome: true,
      set: { weightKg: 12, reps: 10, rir: 2, pain: null },
    });
    const row = await db.getFirstAsync<{ at_home: number }>("SELECT at_home FROM sessions WHERE date = '2027-01-06'", []);
    expect(row?.at_home).toBe(1);
    await setAtHome(db, '2027-01-06', false);
    expect(getTodayPlan('2027-01-06', await loadPlanContext(db)).atHome).toBe(false);
  });

  it('cambia el ejercicio de una letra de la rotación', async () => {
    const id = await createExercise(db, { ...bench, name: 'Elevación lateral con cable tras la espalda', muscle: 'hombro_lateral' });
    await setRotationExercise(db, 'hombro_lateral', 'A', id);
    const plan = getTodayPlan('2027-01-03', await loadPlanContext(db));
    expect(plan.specialization[0]?.exercise?.name).toBe('Elevación lateral con cable tras la espalda');
  });

  it('incremento por equipo: cambia solo los que tenían el valor anterior', async () => {
    const custom = await createExercise(db, { ...bench, equipment: 'polea', loadIncrementKg: 5 });
    const changed = await setLoadIncrement(db, 'polea', 1.25);
    expect((await getLoadIncrements(db)).polea).toBe(1.25);
    const poleas = (await listExercises(db)).filter((e) => e.equipment === 'polea');
    expect(changed).toBe(poleas.length - 1);
    expect(poleas.filter((e) => e.id !== custom).every((e) => e.loadIncrementKg === 1.25)).toBe(true);
    expect((await getExercise(db, custom))?.loadIncrementKg).toBe(5);
  });

  it('series: guardar crea la sesión, numera, borra y renumera', async () => {
    const curl = (await listExercises(db)).find((e) => e.name === 'Curl inclinado con mancuernas')!;
    const base = { date: '2027-01-03', type: 'especializacion' as const, blockId: 1, exerciseId: curl.id };
    const s1 = await saveSet(db, { ...base, set: { weightKg: 10, reps: 12, rir: 2, pain: null } });
    await saveSet(db, { ...base, set: { weightKg: 10, reps: 11, rir: 1, pain: 2 } });
    await saveSet(db, { ...base, set: { weightKg: 10, reps: 10, rir: 0, pain: null } });

    let sets = await loadSetsForDate(db, '2027-01-03');
    expect(sets.map((s) => [s.setNumber, s.reps])).toEqual([
      [1, 12],
      [2, 11],
      [3, 10],
    ]);
    expect(new Set(sets.map((s) => s.sessionId)).size).toBe(1);

    await deleteSet(db, s1);
    sets = await loadSetsForDate(db, '2027-01-03');
    expect(sets.map((s) => [s.setNumber, s.reps])).toEqual([
      [1, 11],
      [2, 10],
    ]);

    for (const s of sets) await deleteSet(db, s.id);
    expect(await loadSessions(db)).toEqual([]);
  });

  it('las series guardadas mueven la rotación al día siguiente', async () => {
    const exercises = await listExercises(db);
    const lateral = exercises.find((e) => e.name === 'Elevación lateral en polea')!;
    await saveSet(db, {
      date: '2027-01-03',
      type: 'especializacion',
      blockId: 1,
      exerciseId: lateral.id,
      set: { weightKg: 5, reps: 15, rir: 2, pain: null },
    });
    const plan = getTodayPlan('2027-01-04', await loadPlanContext(db));
    expect(plan.specialization.map((s) => [s.muscle, s.letter])).toEqual([
      ['hombro_lateral', 'B'],
      ['biceps', 'A'],
    ]);
  });

  it('agujetas: marcar y desmarcar', async () => {
    await setSoreness(db, '2027-01-05', 'biceps', true);
    await setSoreness(db, '2027-01-05', 'biceps', true);
    expect(await loadSorenessForDate(db, '2027-01-05')).toEqual(['biceps']);
    await setSoreness(db, '2027-01-05', 'biceps', false);
    expect(await loadSorenessForDate(db, '2027-01-05')).toEqual([]);
  });

  it('medidas: agregar, listar (recientes primero) y borrar', async () => {
    const empty = { weightKg: null, bodyFatPct: null, armRelaxedCm: null, calfCm: null, shouldersCm: null, waistCm: null, chestCm: null, thighCm: null };
    const first = await addMeasurement(db, { ...empty, date: '2027-01-02', weightKg: 78 });
    await addMeasurement(db, { ...empty, date: '2027-01-16', weightKg: 78.5, armRelaxedCm: 36 });
    expect((await listMeasurements(db)).map((m) => [m.date, m.weightKg, m.source])).toEqual([
      ['2027-01-16', 78.5, 'manual'],
      ['2027-01-02', 78, 'manual'],
    ]);
    await deleteMeasurement(db, first);
    expect((await listMeasurements(db)).length).toBe(1);
  });

  it('adelantar el mantenimiento cambia las fechas del bloque', async () => {
    await advanceBlockMaintenance(db, 1, '2027-01-28');
    const block = (await listBlocks(db))[0]!;
    expect([block.endDate, block.maintStartDate, block.maintEndDate]).toEqual(['2027-01-27', '2027-01-28', '2027-02-13']);
    const plan = getTodayPlan('2027-01-28', await loadPlanContext(db));
    expect(plan.phase).toBe('mantenimiento');
  });
});
