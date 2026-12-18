import { routinePhaseTable } from '../../domain/routineAdjustments';
import { indexExercises } from '../../domain/sessions';
import { loadPlanContext, loadRoutines } from '../../repositories/planRepository';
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
    expect(await count('exercises')).toBe(45); // 16 de la rotación + 29 de la rutina base
    expect(await count('blocks')).toBe(4);
    expect(await count('routines')).toBe(4);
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

  it('rutina base: Upper A, Lower A, Upper B y Lower B, en ese orden (el de la sugerencia)', async () => {
    const rows = await db.getAllAsync<{ name: string; kind: string }>('SELECT name, kind FROM routines ORDER BY id', []);
    expect(rows.map((r) => ({ ...r }))).toEqual([
      { name: 'Upper A', kind: 'upper' },
      { name: 'Lower A', kind: 'lower' },
      { name: 'Upper B', kind: 'upper' },
      { name: 'Lower B', kind: 'lower' },
    ]);
    expect(await count('routine_exercises')).toBe(33);
  });

  it('ejercicios de la rutina base con series×reps y nota como en el CLAUDE.md', async () => {
    const routines = await loadRoutines(db);
    const exercises = indexExercises((await loadPlanContext(db)).exercises);
    const describe = (name: string) => {
      const routine = routines.find((r) => r.name === name)!;
      return routine.exercises.map((e) => {
        const ex = exercises.get(e.exerciseId)!;
        const repMin = e.repMin ?? ex.repMin;
        const repMax = e.repMax ?? ex.repMax;
        const reps = repMin === null ? 'máx' : `${repMin}–${repMax}`;
        return `${ex.name} ${e.targetSets}×${reps}${e.note ? ` · ${e.note}` : ''}`;
      });
    };
    expect(describe('Upper A')).toEqual([
      'Press banca 4×6–8 · Compuesto, RIR 2–3, descanso 2–3 min',
      'Press inclinado mancuernas 3×8–10 · Pecho superior',
      'Dominadas 4×8–10 · Anchura dorsal',
      'Remo con barra 3×8–10 · Grosor',
      'Press militar 3×8–10 · Deltoides anterior',
      'Elevaciones laterales cable 3×12–15 · Punto débil, anchura',
      'Curl bíceps mancuerna 3×8–12 · RIR 1–2',
      'Extensión tríceps polea baja 3×10–12 · RIR 1–2',
    ]);
    expect(describe('Lower A')).toEqual([
      'Sentadilla 4×6–8 · Compuesto, descanso 2–3 min',
      'Prensa 3×10–12 · Volumen',
      'Extensión de cuádriceps 3×12–15 · Tensión en estiramiento',
      'Abductores 4×12–15',
      'Gemelo en prensa 4×8–12 · Punto débil',
      'Gemelo sentado 3×12–15 · Segundo estímulo',
      'Crunch 4×12–15 · Con carga',
      'Plancha 3×máx · Antiflexión',
      'Curl femoral sentado bilateral 4×10–12',
    ]);
    expect(describe('Upper B')).toEqual([
      'Press inclinado barra 4×6–8 · Pecho superior, compuesto',
      'Aperturas / pec deck 3×12–15 · Estiramiento',
      'Remo en máquina 4×10–12 · Grosor',
      'Pull-over 3×10–12 · Estiramiento dorsal',
      'Elevaciones laterales cable 3×15–20 · Punto débil, más reps',
      'Deltoide posterior 3×15–20 · Posterior',
      'Curl martillo 3×10–12 · Brazo/antebrazo',
      'Tríceps sobre hombro polea 3×10–12',
    ]);
    expect(describe('Lower B')).toEqual([
      'Peso muerto rumano 4×8–10 · Cadera, estiramiento',
      'Hip thrust 3×10–12',
      'Curl femoral sentado 4×10–12 · Aislamiento',
      'Prensa pies altos 3×12–15 · Glúteo/femoral',
      'Extensión de cuádriceps 3×12–15',
      'Gemelo sentado 4×12–15 · Punto débil',
      'Gemelo de pie 3×10–15 · Gastrocnemio',
      'Elevación de piernas 4×12–15 · Abdomen inferior',
    ]);
  });

  it('los repetidos son el mismo ejercicio (mismo historial); curl martillo es el de la rotación', async () => {
    const names = await db.getAllAsync<{ name: string; n: number }>(
      'SELECT name, COUNT(*) AS n FROM exercises GROUP BY name HAVING n > 1',
      [],
    );
    expect(names).toEqual([]);
    const hammer = await db.getFirstAsync<{ id: number; rep_min: number }>(
      "SELECT e.id, e.rep_min FROM exercises e JOIN block_rotation r ON r.exercise_id = e.id WHERE r.muscle = 'biceps' AND r.letter = 'C'",
      [],
    );
    expect(hammer?.rep_min).toBe(8); // la rotación sigue en 8–12; Upper B usa 10–12
  });

  // Las 4 tablas de "Cómo queda cada sesión en cada fase" del CLAUDE.md (null = —).
  const PHASE_TABLES: Record<string, [string, number, number | null, number | null][]> = {
    'Upper A': [
      ['Press banca', 4, 3, 3],
      ['Press inclinado mancuernas', 3, 2, 2],
      ['Dominadas', 4, 3, 3],
      ['Remo con barra', 3, 2, 2],
      ['Press militar', 3, 2, 2],
      ['Elevaciones laterales cable', 3, null, 3],
      ['Curl bíceps mancuerna', 3, null, 3],
      ['Extensión tríceps polea baja', 3, 3, null],
    ],
    'Lower A': [
      ['Sentadilla', 4, 3, 3],
      ['Prensa', 3, 2, 2],
      ['Extensión de cuádriceps', 3, 3, 3],
      ['Abductores', 4, 4, 4],
      ['Gemelo en prensa', 4, 4, null],
      ['Gemelo sentado', 3, 3, null],
      ['Crunch', 4, 4, 4],
      ['Plancha', 3, 3, 3],
      ['Curl femoral sentado bilateral', 4, 4, 4],
    ],
    'Upper B': [
      ['Press inclinado barra', 4, 3, 3],
      ['Aperturas / pec deck', 3, 3, 3],
      ['Remo en máquina', 4, 3, 3],
      ['Pull-over', 3, 3, 3],
      ['Elevaciones laterales cable', 3, null, 3],
      ['Deltoide posterior', 3, 3, 3],
      ['Curl martillo', 3, null, 3],
      ['Tríceps sobre hombro polea', 3, 3, null],
    ],
    'Lower B': [
      ['Peso muerto rumano', 4, 3, 3],
      ['Hip thrust', 3, 2, 2],
      ['Curl femoral sentado', 4, 4, 4],
      ['Prensa pies altos', 3, 2, 2],
      ['Extensión de cuádriceps', 3, 3, 3],
      ['Gemelo sentado', 4, 4, null],
      ['Gemelo de pie', 3, 3, null],
      ['Elevación de piernas', 4, 4, 4],
    ],
  };

  it.each(Object.keys(PHASE_TABLES))('%s: series por fase (M, E1, E2) como en las tablas', async (name) => {
    const ctx = await loadPlanContext(db);
    const routine = ctx.routines.find((r) => r.name === name)!;
    const table = routinePhaseTable({
      routine,
      blocks: ctx.blocks,
      exercisesById: indexExercises(ctx.exercises),
      physioOkCalves: true,
    });
    expect(table.columns.map((c) => c.key)).toEqual(['M', 'E1', 'E2']);
    expect(table.rows.map((r) => [r.exercise.name, ...r.sets])).toEqual(PHASE_TABLES[name]);
  });

  it('"en casa" de la rotación como en el CLAUDE.md', async () => {
    const rows = await db.getAllAsync<{ key: string; home_ok: string }>(
      `SELECT r.muscle || '_' || r.letter AS key, e.home_ok FROM block_rotation r
       JOIN exercises e ON e.id = r.exercise_id ORDER BY r.muscle, r.letter`,
      [],
    );
    expect(Object.fromEntries(rows.map((r) => [r.key, r.home_ok]))).toEqual({
      biceps_A: 'con_banco',
      biceps_B: 'no',
      biceps_C: 'si',
      biceps_D: 'no',
      gemelos_A: 'no',
      gemelos_B: 'no',
      gemelos_C: 'no',
      gemelos_D: 'si',
      hombro_lateral_A: 'no',
      hombro_lateral_B: 'si',
      hombro_lateral_C: 'no',
      hombro_lateral_D: 'con_banco',
      triceps_A: 'no',
      triceps_B: 'no',
      triceps_C: 'no',
      triceps_D: 'si',
    });
  });

  it('el fisio todavía no dio el visto bueno para gemelos', async () => {
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'physio_ok_calves'",
      [],
    );
    expect(row?.value).toBe('false');
  });

  it('sin plantilla elegida para ningún día (no hay días fijos)', async () => {
    expect(await count('day_routines')).toBe(0);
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
    expect(version?.user_version).toBe(LATEST_VERSION);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM body_measurements', []))?.n).toBe(1);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM diet_targets', []))?.n).toBe(3);
    expect(
      (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'diet_scenario'", []))?.value,
    ).toBe('mantenimiento');
    db.close();
  });
});

describe('actualizar una base existente (v3 → v4, rutina base)', () => {
  /** v4 todavía repartía las plantillas por días (columna que la app ya no usa desde v5). */
  async function weekdaysById(db: ReturnType<typeof createTestDb>) {
    const rows = await db.getAllAsync<{ id: number; weekdays: string }>('SELECT id, weekdays FROM routines', []);
    return new Map(rows.map((r) => [r.id, JSON.parse(r.weekdays) as number[]]));
  }

  async function dbAtV3() {
    const db = createTestDb();
    for (const m of MIGRATIONS.filter((x) => x.version <= 3)) {
      await m.up(db);
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    }
    return db;
  }

  it('parte Upper/Lower en A y B, llena las plantillas y conserva las series registradas', async () => {
    const db = await dbAtV3();
    const { lastInsertRowId: sessionId } = await db.runAsync(
      "INSERT INTO sessions (date, type, block_id) VALUES ('2027-01-03', 'especializacion', 1)",
      [],
    );
    await db.runAsync(
      'INSERT INTO session_sets (session_id, exercise_id, set_number, weight_kg, reps) VALUES (?, 1, 1, 5, 15)',
      [sessionId],
    );

    await migrateDbIfNeeded(db);

    const routines = await loadRoutines(db);
    const days = await weekdaysById(db);
    expect(routines.map((r) => [r.name, days.get(r.id), r.exercises.length])).toEqual([
      ['Upper A', [1], 8],
      ['Lower A', [2], 9],
      ['Upper B', [4], 8],
      ['Lower B', [5], 8],
    ]);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM session_sets', []))?.n).toBe(1);
    const blocks = (await loadPlanContext(db)).blocks;
    expect(blocks[0]?.routineAdjustments.specialization.upper).toEqual({
      removeMuscles: ['hombro_lateral', 'biceps'],
      setOverrideByMuscle: {},
      setDeltaByMuscle: {},
      setDeltaCompound: -1,
      setDeltaOthers: 0,
    });
    db.close();
  });

  it('no toca una plantilla que Juan ya llenó ni sus días', async () => {
    const db = await dbAtV3();
    const { lastInsertRowId: exerciseId } = await db.runAsync(
      "INSERT INTO exercises (name, muscle, rep_min, rep_max, equipment) VALUES ('press banca', 'pecho', 5, 5, 'barra')",
      [],
    );
    await db.runAsync(
      "INSERT INTO routine_exercises (routine_id, exercise_id, sort_order, target_sets) VALUES (1, ?, 1, 5)",
      [exerciseId],
    );
    await db.runAsync("UPDATE routines SET name = 'Torso', weekdays = '[1]' WHERE id = 1", []);
    const { lastInsertRowId: hipThrustId } = await db.runAsync(
      "INSERT INTO exercises (name, muscle, rep_min, rep_max, equipment) VALUES ('Hip Thrust ', 'gluteos', 8, 12, 'barra')",
      [],
    );

    await migrateDbIfNeeded(db);

    const routines = await loadRoutines(db);
    const days = await weekdaysById(db);
    expect(routines.map((r) => [r.name, days.get(r.id), r.exercises.length])).toEqual([
      ['Torso', [1], 1],
      ['Lower A', [2], 9],
      ['Upper B', [], 8], // Juan le había quitado el jueves al upper
      ['Lower B', [5], 8],
    ]);
    // Su "press banca" queda compuesto (sigue solo en su plantilla)
    const bench = await db.getFirstAsync<{ is_compound: number }>('SELECT is_compound FROM exercises WHERE id = ?', [
      exerciseId,
    ]);
    expect(bench?.is_compound).toBe(1);
    // Lower B reutiliza su "Hip Thrust" (mismo historial) con sus reps 8–12; la plantilla guarda 10–12
    const lowerB = routines.find((r) => r.name === 'Lower B')!;
    const hip = lowerB.exercises.find((e) => e.exerciseId === hipThrustId);
    expect([hip?.repMin, hip?.repMax]).toEqual([10, 12]);
    const hipRows = await db.getAllAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM exercises WHERE lower(trim(name)) = 'hip thrust'",
      [],
    );
    expect(hipRows[0]?.n).toBe(1);
    db.close();
  });
});
