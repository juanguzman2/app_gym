import { migrateDbIfNeeded } from '../database';
import { LATEST_VERSION, MIGRATIONS } from '../migrations';
import { createTestDb } from './testDb';

describe('migraciones', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(async () => {
    db = createTestDb();
    await migrateDbIfNeeded(db);
  });
  afterEach(() => db.close());

  const count = async (table: string) =>
    (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`, []))?.n;

  it('deja la base en la última versión', async () => {
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(row?.user_version).toBe(LATEST_VERSION);
  });

  it('es idempotente: correrla otra vez no duplica datos', async () => {
    await migrateDbIfNeeded(db);
    expect(await count('exercises')).toBe(16);
    expect(await count('blocks')).toBe(4);
  });

  it('carga la rotación A–D de los 4 músculos', async () => {
    const rows = await db.getAllAsync<{ muscle: string; letter: string; name: string }>(
      `SELECT r.muscle, r.letter, e.name FROM block_rotation r
       JOIN exercises e ON e.id = r.exercise_id ORDER BY r.muscle, r.letter`,
      [],
    );
    expect(rows).toHaveLength(16);
    expect(rows.find((r) => r.muscle === 'biceps' && r.letter === 'B')?.name).toBe('Curl Bayesian en polea');
    expect(rows.find((r) => r.muscle === 'gemelos' && r.letter === 'D')?.name).toBe(
      'Elevación a una pierna con mancuerna',
    );
  });

  it('flexiones cerradas: peso corporal y al fallo técnico (sin rango)', async () => {
    const row = await db.getFirstAsync<{ rep_min: number | null; is_bodyweight: number }>(
      "SELECT rep_min, is_bodyweight FROM exercises WHERE name = 'Flexiones cerradas'",
      [],
    );
    expect(row).toEqual({ rep_min: null, is_bodyweight: 1 });
  });

  it('incrementos: 1 kg mancuerna, 2,5 kg polea', async () => {
    const rows = await db.getAllAsync<{ equipment: string; inc: number }>(
      'SELECT DISTINCT equipment, load_increment_kg AS inc FROM exercises ORDER BY equipment',
      [],
    );
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { equipment: 'barra', inc: 2.5 },
      { equipment: 'mancuerna', inc: 1 },
      { equipment: 'maquina', inc: 2.5 },
      { equipment: 'peso_corporal', inc: 0 },
      { equipment: 'polea', inc: 2.5 },
    ]);
  });

  it('plantillas de upper/lower vacías con sus días', async () => {
    const rows = await db.getAllAsync<{ name: string; weekdays: string }>(
      'SELECT name, weekdays FROM routines ORDER BY id',
      [],
    );
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { name: 'Upper', weekdays: '[1,4]' },
      { name: 'Lower', weekdays: '[2,5]' },
    ]);
    expect(await count('routine_exercises')).toBe(0);
  });

  it('el fisio todavía no dio el visto bueno para gemelos', async () => {
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'physio_ok_calves'",
      [],
    );
    expect(row?.value).toBe('false');
  });

  it('las llaves foráneas están activas', async () => {
    await expect(
      db.runAsync('INSERT INTO session_sets (session_id, exercise_id, set_number, reps) VALUES (999, 1, 1, 10)', []),
    ).rejects.toThrow();
  });

  it('el dolor solo admite 0–10', async () => {
    const { lastInsertRowId } = await db.runAsync(
      "INSERT INTO sessions (date, type) VALUES ('2027-01-03', 'especializacion')",
      [],
    );
    await expect(
      db.runAsync(
        'INSERT INTO session_sets (session_id, exercise_id, set_number, reps, pain_0_10) VALUES (?, 1, 1, 10, 11)',
        [lastInsertRowId],
      ),
    ).rejects.toThrow();
  });
});

describe('actualizar una base existente (v2 → v3, dieta)', () => {
  it('agrega las tablas de dieta sin tocar lo que ya había', async () => {
    const db = createTestDb();
    for (const m of MIGRATIONS.filter((x) => x.version <= 2)) {
      await m.up(db);
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    }
    await db.runAsync("INSERT INTO body_measurements (date, weight_kg) VALUES ('2027-01-02', 78)", []);

    await migrateDbIfNeeded(db);

    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    expect(version?.user_version).toBe(3);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM body_measurements', []))?.n).toBe(1);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM diet_targets', []))?.n).toBe(3);
    expect(
      (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'diet_scenario'", []))?.value,
    ).toBe('mantenimiento');
    db.close();
  });
});
