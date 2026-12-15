import { DEFAULT_LOAD_INCREMENTS, SETTING_KEYS } from '../db/seedData';
import type { SqlDb } from '../db/sql';
import type { ExerciseInput } from '../domain/forms';
import type { Equipment, Exercise } from '../domain/types';
import { toExercise, type ExerciseRow } from './mappers';
import { getSetting, setSetting } from './settingsRepository';

export async function listExercises(db: SqlDb): Promise<Exercise[]> {
  const rows = await db.getAllAsync<ExerciseRow>('SELECT * FROM exercises ORDER BY name COLLATE NOCASE', []);
  return rows.map(toExercise);
}

export async function getExercise(db: SqlDb, id: number): Promise<Exercise | null> {
  const row = await db.getFirstAsync<ExerciseRow>('SELECT * FROM exercises WHERE id = ?', [id]);
  return row ? toExercise(row) : null;
}

export async function createExercise(db: SqlDb, input: ExerciseInput): Promise<number> {
  const { lastInsertRowId } = await db.runAsync(
    `INSERT INTO exercises (name, muscle, rep_min, rep_max, technique_note, load_increment_kg, is_bodyweight, equipment,
       is_compound, home_ok)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    exerciseParams(input),
  );
  return lastInsertRowId;
}

export async function updateExercise(db: SqlDb, id: number, input: ExerciseInput): Promise<void> {
  await db.runAsync(
    `UPDATE exercises SET name = ?, muscle = ?, rep_min = ?, rep_max = ?, technique_note = ?,
       load_increment_kg = ?, is_bodyweight = ?, equipment = ?, is_compound = ?, home_ok = ?
     WHERE id = ?`,
    [...exerciseParams(input), id],
  );
}

function exerciseParams(input: ExerciseInput) {
  return [
    input.name,
    input.muscle,
    input.repMin,
    input.repMax,
    input.techniqueNote,
    input.loadIncrementKg,
    input.isBodyweight ? 1 : 0,
    input.equipment,
    input.isCompound ? 1 : 0,
    input.homeOk,
  ];
}

export type LoadIncrements = Record<Equipment, number>;

export async function getLoadIncrements(db: SqlDb): Promise<LoadIncrements> {
  const out = { ...DEFAULT_LOAD_INCREMENTS };
  for (const equipment of Object.keys(out) as Equipment[]) {
    const value = Number(await getSetting(db, SETTING_KEYS.loadIncrement(equipment)));
    if (Number.isFinite(value) && value >= 0) out[equipment] = value;
  }
  return out;
}

/**
 * Cambia el incremento por defecto de un tipo de equipo. Los ejercicios de ese
 * equipo que tenían el valor anterior pasan al nuevo; los que Juan ajustó a
 * mano se quedan como están. Devuelve cuántos ejercicios cambiaron.
 */
export async function setLoadIncrement(db: SqlDb, equipment: Equipment, kg: number): Promise<number> {
  let changed = 0;
  await db.withTransactionAsync(async () => {
    const previous = (await getLoadIncrements(db))[equipment];
    await setSetting(db, SETTING_KEYS.loadIncrement(equipment), String(kg));
    const result = await db.runAsync(
      'UPDATE exercises SET load_increment_kg = ? WHERE equipment = ? AND load_increment_kg = ?',
      [kg, equipment, previous],
    );
    changed = result.changes;
  });
  return changed;
}
