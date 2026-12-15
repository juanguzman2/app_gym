import { createTestDb } from '../../db/__tests__/testDb';
import { migrateDbIfNeeded } from '../../db/database';
import { getTodayPlan } from '../../domain/todayPlan';
import { loadPlanContext } from '../planRepository';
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

    const plan = getTodayPlan('2027-01-04', await loadPlanContext(db));
    expect(plan.specialization.map((s) => [s.muscle, s.letter])).toEqual([
      ['hombro_lateral', 'A'],
      ['biceps', 'B'],
    ]);
    // Lunes: Upper vacío hasta que Juan lo cargue
    expect(plan.gym?.routine.name).toBe('Upper');
    expect(plan.notices.map((n) => n.code)).toContain('plantilla_vacia');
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
