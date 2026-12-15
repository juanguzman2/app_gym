import { defaultDietTargets } from '../domain/diet';
import {
  DEFAULT_LOAD_INCREMENTS,
  SEED_BLOCKS,
  SEED_ROTATION_EXERCISES,
  SEED_ROUTINES,
  SEED_SETTINGS,
  seedBlockAdjustments,
  SETTING_KEYS,
} from './seedData';
import type { SqlDb } from './sql';

export interface Migration {
  version: number;
  name: string;
  up(db: SqlDb): Promise<void>;
}

const SCHEMA_V1 = `
CREATE TABLE exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  muscle TEXT NOT NULL,
  rep_min INTEGER,
  rep_max INTEGER,
  technique_note TEXT,
  load_increment_kg REAL NOT NULL DEFAULT 2.5,
  is_bodyweight INTEGER NOT NULL DEFAULT 0,
  equipment TEXT
);

CREATE TABLE routines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('upper', 'lower')),
  weekdays TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE routine_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  routine_id INTEGER NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id),
  sort_order INTEGER NOT NULL,
  target_sets INTEGER NOT NULL CHECK (target_sets > 0)
);

CREATE TABLE blocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  maint_start_date TEXT NOT NULL,
  maint_end_date TEXT NOT NULL,
  muscles TEXT NOT NULL,
  routine_adjustments TEXT NOT NULL
);

CREATE TABLE block_rotation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  muscle TEXT NOT NULL,
  letter TEXT NOT NULL CHECK (letter IN ('A', 'B', 'C', 'D')),
  exercise_id INTEGER NOT NULL REFERENCES exercises(id),
  UNIQUE (muscle, letter)
);

CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('especializacion', 'upper', 'lower', 'mantenimiento')),
  block_id INTEGER REFERENCES blocks(id),
  notes TEXT
);
CREATE INDEX idx_sessions_date ON sessions(date);

CREATE TABLE session_sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id),
  set_number INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER NOT NULL,
  rir INTEGER,
  pain_0_10 INTEGER CHECK (pain_0_10 BETWEEN 0 AND 10)
);
CREATE INDEX idx_session_sets_session ON session_sets(session_id);
CREATE INDEX idx_session_sets_exercise ON session_sets(exercise_id);

CREATE TABLE morning_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  joint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('mejor', 'igual', 'peor')),
  UNIQUE (date, joint)
);

CREATE TABLE soreness_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  muscle TEXT NOT NULL,
  UNIQUE (date, muscle)
);

CREATE TABLE body_measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  weight_kg REAL,
  body_fat_pct REAL,
  arm_relaxed_cm REAL,
  calf_cm REAL,
  shoulders_cm REAL,
  waist_cm REAL,
  chest_cm REAL,
  thigh_cm REAL,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'bascula_import')),
  notes TEXT
);
CREATE INDEX idx_body_measurements_date ON body_measurements(date);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

async function seedV2(db: SqlDb): Promise<void> {
  const exerciseIds = new Map<string, number>();
  for (const e of SEED_ROTATION_EXERCISES) {
    const { lastInsertRowId } = await db.runAsync(
      `INSERT INTO exercises (name, muscle, rep_min, rep_max, technique_note, load_increment_kg, is_bodyweight, equipment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        e.name,
        e.muscle,
        e.repMin,
        e.repMax,
        e.techniqueNote,
        DEFAULT_LOAD_INCREMENTS[e.equipment],
        e.equipment === 'peso_corporal' ? 1 : 0,
        e.equipment,
      ],
    );
    exerciseIds.set(e.key, lastInsertRowId);
  }

  for (const e of SEED_ROTATION_EXERCISES) {
    await db.runAsync('INSERT INTO block_rotation (muscle, letter, exercise_id) VALUES (?, ?, ?)', [
      e.muscle,
      e.letter,
      exerciseIds.get(e.key) ?? null,
    ]);
  }

  for (const b of SEED_BLOCKS) {
    await db.runAsync(
      `INSERT INTO blocks (number, name, start_date, end_date, maint_start_date, maint_end_date, muscles, routine_adjustments)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.number,
        b.name,
        b.startDate,
        b.endDate,
        b.maintStartDate,
        b.maintEndDate,
        JSON.stringify(b.muscles),
        JSON.stringify(seedBlockAdjustments(b)),
      ],
    );
  }

  for (const r of SEED_ROUTINES) {
    await db.runAsync('INSERT INTO routines (name, kind, weekdays) VALUES (?, ?, ?)', [
      r.name,
      r.kind,
      JSON.stringify(r.weekdays),
    ]);
  }

  for (const [key, value] of Object.entries(SEED_SETTINGS)) {
    await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }
}

const SCHEMA_V3_DIET = `
CREATE TABLE recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  meal TEXT NOT NULL CHECK (meal IN ('desayuno', 'almuerzo', 'cena', 'snack')),
  kcal REAL NOT NULL CHECK (kcal > 0),
  protein_g REAL NOT NULL DEFAULT 0,
  carbs_g REAL NOT NULL DEFAULT 0,
  fat_g REAL NOT NULL DEFAULT 0,
  notes TEXT
);

-- Copia los valores de la receta: editarla o borrarla no cambia los días pasados.
CREATE TABLE meal_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  meal TEXT NOT NULL CHECK (meal IN ('desayuno', 'almuerzo', 'cena', 'snack')),
  servings REAL NOT NULL DEFAULT 1 CHECK (servings > 0),
  kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL
);
CREATE INDEX idx_meal_log_date ON meal_log(date);

CREATE TABLE diet_targets (
  scenario TEXT PRIMARY KEY CHECK (scenario IN ('deficit', 'mantenimiento', 'volumen')),
  kcal REAL NOT NULL CHECK (kcal > 0),
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL
);
`;

async function dietV3(db: SqlDb): Promise<void> {
  await db.execAsync(SCHEMA_V3_DIET);
  for (const t of defaultDietTargets()) {
    await db.runAsync(
      'INSERT INTO diet_targets (scenario, kcal, protein_g, carbs_g, fat_g) VALUES (?, ?, ?, ?, ?)',
      [t.scenario, t.kcal, t.proteinG, t.carbsG, t.fatG],
    );
  }
  await db.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [
    SETTING_KEYS.dietScenario,
    'mantenimiento',
  ]);
}

/** Nunca edites una migración ya publicada: agrega una nueva al final. */
export const MIGRATIONS: Migration[] = [
  { version: 1, name: 'esquema inicial', up: (db) => db.execAsync(SCHEMA_V1) },
  { version: 2, name: 'datos iniciales (bloques, rotación, plantillas, ajustes)', up: seedV2 },
  { version: 3, name: 'dieta: recetas, comidas del día y objetivos por escenario', up: dietV3 },
];

export const LATEST_VERSION = MIGRATIONS.at(-1)?.version ?? 0;
