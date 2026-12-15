import type { SqlDb } from '../db/sql';
import type { RoutineEntryInput } from '../domain/forms';
import type { Muscle, RotationLetter } from '../domain/types';

export async function addRoutineExercise(
  db: SqlDb,
  routineId: number,
  exerciseId: number,
  targetSets: number,
): Promise<number> {
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM routine_exercises WHERE routine_id = ?',
    [routineId],
  );
  const { lastInsertRowId } = await db.runAsync(
    'INSERT INTO routine_exercises (routine_id, exercise_id, sort_order, target_sets) VALUES (?, ?, ?, ?)',
    [routineId, exerciseId, row?.next ?? 1, targetSets],
  );
  return lastInsertRowId;
}

export async function setRoutineExerciseSets(db: SqlDb, id: number, targetSets: number): Promise<void> {
  if (!Number.isInteger(targetSets) || targetSets < 1) throw new Error('Mínimo 1 serie');
  await db.runAsync('UPDATE routine_exercises SET target_sets = ? WHERE id = ?', [targetSets, id]);
}

/** Reps y nota del ejercicio en esta plantilla (null = las del ejercicio). */
export async function setRoutineExerciseDetails(db: SqlDb, id: number, input: RoutineEntryInput): Promise<void> {
  await db.runAsync('UPDATE routine_exercises SET rep_min = ?, rep_max = ?, notes = ? WHERE id = ?', [
    input.repMin,
    input.repMax,
    input.note,
    id,
  ]);
}

/** Cambia el ejercicio y vuelve a las reps del ejercicio nuevo (la nota se queda). */
export async function replaceRoutineExercise(db: SqlDb, id: number, exerciseId: number): Promise<void> {
  await db.runAsync('UPDATE routine_exercises SET exercise_id = ?, rep_min = NULL, rep_max = NULL WHERE id = ?', [
    exerciseId,
    id,
  ]);
}

/** Sube (-1) o baja (+1) un ejercicio dentro de su plantilla y renumera 1…n. */
export async function moveRoutineExercise(db: SqlDb, id: number, direction: -1 | 1): Promise<void> {
  await db.withTransactionAsync(async () => {
    const current = await db.getFirstAsync<{ routine_id: number }>(
      'SELECT routine_id FROM routine_exercises WHERE id = ?',
      [id],
    );
    if (!current) return;
    const items = await db.getAllAsync<{ id: number }>(
      'SELECT id FROM routine_exercises WHERE routine_id = ? ORDER BY sort_order, id',
      [current.routine_id],
    );
    const ids = items.map((i) => i.id);
    const from = ids.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to] as number, ids[from] as number];
    for (const [index, itemId] of ids.entries()) {
      await db.runAsync('UPDATE routine_exercises SET sort_order = ? WHERE id = ?', [index + 1, itemId]);
    }
  });
}

export async function removeRoutineExercise(db: SqlDb, id: number): Promise<void> {
  await db.runAsync('DELETE FROM routine_exercises WHERE id = ?', [id]);
}

export async function setRoutineWeekdays(db: SqlDb, routineId: number, weekdays: number[]): Promise<void> {
  const clean = [...new Set(weekdays)].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b);
  await db.runAsync('UPDATE routines SET weekdays = ? WHERE id = ?', [JSON.stringify(clean), routineId]);
}

/** Cambia el ejercicio de una letra de la rotación A–D. */
export async function setRotationExercise(
  db: SqlDb,
  muscle: Muscle,
  letter: RotationLetter,
  exerciseId: number,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO block_rotation (muscle, letter, exercise_id) VALUES (?, ?, ?)
     ON CONFLICT(muscle, letter) DO UPDATE SET exercise_id = excluded.exercise_id`,
    [muscle, letter, exerciseId],
  );
}
