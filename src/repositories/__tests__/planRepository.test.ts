import { createTestDb } from '../../db/__tests__/testDb';
import { migrateDbIfNeeded } from '../../db/database';
import { getTodayPlan } from '../../domain/todayPlan';
import { loadDayRoutines, loadPlanContext, loadRoutines, setDayRoutine } from '../planRepository';
import { setPhysioOkCalves } from '../settingsRepository';

describe('loadPlanContext + getTodayPlan con la base real', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(async () => {
    db = createTestDb();
    await migrateDbIfNeeded(db);
  });
  afterEach(() => db.close());

  it('día 1 del bloque 1: elevación lateral en polea y curl inclinado, 2 series', async () => {
    const plan = getTodayPlan('2027-01-03', await loadPlanContext(db));
    expect(plan.specialization.map((s) => [s.exercise?.name, s.sets])).toEqual([
      ['Elevación lateral en polea', 2],
      ['Curl inclinado con mancuernas', 2],
    ]);
  });

  it('las sesiones guardadas mueven la rotación', async () => {
    const { lastInsertRowId: sessionId } = await db.runAsync(
      "INSERT INTO sessions (date, type, block_id) VALUES ('2027-01-03', 'especializacion', 1)",
      [],
    );
    const curl = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM exercises WHERE name = 'Curl inclinado con mancuernas'",
      [],
    );
    await db.runAsync(
      'INSERT INTO session_sets (session_id, exercise_id, set_number, weight_kg, reps, rir, pain_0_10) VALUES (?, ?, 1, 10, 12, 2, NULL)',
      [sessionId, curl?.id ?? null],
    );

    const upperA = (await loadRoutines(db)).find((r) => r.name === 'Upper A')!;
    await setDayRoutine(db, '2027-01-04', upperA.id);
    const plan = getTodayPlan('2027-01-04', await loadPlanContext(db));
    expect(plan.specialization.map((s) => [s.muscle, s.letter])).toEqual([
      ['hombro_lateral', 'A'],
      ['biceps', 'B'],
    ]);
    // Eligió Upper A: con los ajustes de E1 (sin elevaciones laterales ni curl)
    expect(plan.gym?.routine.name).toBe('Upper A');
    expect(plan.gym?.exercises.map((e) => [e.exercise.name, e.sets])).toEqual([
      ['Press banca', 3],
      ['Press inclinado mancuernas', 2],
      ['Dominadas', 3],
      ['Remo con barra', 2],
      ['Press militar', 2],
      ['Extensión tríceps polea baja', 3],
    ]);
    expect(plan.notices.map((n) => n.code)).not.toContain('plantilla_vacia');
  });

  it('la plantilla del día: ninguna por defecto, se elige, se cambia y se quita', async () => {
    const [upperA, lowerA] = await loadRoutines(db);
    const monday = getTodayPlan('2027-01-04', await loadPlanContext(db));
    expect(monday.gym).toBeNull();
    expect(monday.routineChoice.options.map((r) => r.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B']);
    expect(monday.routineChoice.suggested?.name).toBe('Upper A');

    await setDayRoutine(db, '2027-01-04', upperA!.id);
    await setDayRoutine(db, '2027-01-04', lowerA!.id); // cambia de idea
    expect(await loadDayRoutines(db)).toEqual([{ date: '2027-01-04', routineId: lowerA!.id }]);
    expect(getTodayPlan('2027-01-04', await loadPlanContext(db)).gym?.routine.name).toBe('Lower A');
    expect(getTodayPlan('2027-01-05', await loadPlanContext(db)).routineChoice.suggested?.name).toBe('Upper B');

    await setDayRoutine(db, '2027-01-04', null);
    expect(await loadDayRoutines(db)).toEqual([]);
  });

  it('borrar una plantilla quita sus días elegidos', async () => {
    const [upperA] = await loadRoutines(db);
    await setDayRoutine(db, '2027-01-04', upperA!.id);
    await db.runAsync('DELETE FROM routines WHERE id = ?', [upperA!.id]);
    expect(await loadDayRoutines(db)).toEqual([]);
  });

  it('gemelos aparecen después de confirmar el visto bueno del fisio', async () => {
    const before = getTodayPlan('2027-02-14', await loadPlanContext(db));
    expect(before.specialization[1]?.status).toBe('bloqueado');

    await setPhysioOkCalves(db, true);
    const after = getTodayPlan('2027-02-14', await loadPlanContext(db));
    expect(after.specialization[1]).toMatchObject({ status: 'toca', schedule: 'alternos' });
    expect(after.specialization[1]?.exercise?.name).toBe('Elevación de pie en máquina o Smith');
  });
});
