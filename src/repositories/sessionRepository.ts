import type { SqlDb } from '../db/sql';
import type { SetInput } from '../domain/forms';
import type { IsoDate, Muscle, SessionSet, SessionType } from '../domain/types';
import { toSessionType } from './mappers';

export interface LoggedSet extends SessionSet {
  id: number;
  sessionId: number;
  sessionType: SessionType;
}

/**
 * Guarda una serie. Busca (o crea) la sesión del día de ese tipo y le pone el
 * siguiente número de serie de ese ejercicio.
 */
export async function saveSet(
  db: SqlDb,
  params: {
    date: IsoDate;
    type: SessionType;
    blockId: number | null;
    exerciseId: number;
    /** "Hoy entreno en casa": se anota en la sesión. */
    atHome?: boolean;
    set: SetInput;
  },
): Promise<number> {
  const { date, type, blockId, exerciseId, atHome = false, set } = params;
  let setId = 0;
  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM sessions WHERE date = ? AND type = ? ORDER BY id LIMIT 1',
      [date, type],
    );
    const sessionId =
      existing?.id ??
      (await db.runAsync('INSERT INTO sessions (date, type, block_id) VALUES (?, ?, ?)', [date, type, blockId]))
        .lastInsertRowId;
    if (atHome) await db.runAsync('UPDATE sessions SET at_home = 1 WHERE id = ?', [sessionId]);
    const next = await db.getFirstAsync<{ n: number }>(
      'SELECT COALESCE(MAX(set_number), 0) + 1 AS n FROM session_sets WHERE session_id = ? AND exercise_id = ?',
      [sessionId, exerciseId],
    );
    const result = await db.runAsync(
      `INSERT INTO session_sets (session_id, exercise_id, set_number, weight_kg, reps, rir, pain_0_10)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sessionId, exerciseId, next?.n ?? 1, set.weightKg, set.reps, set.rir, set.pain],
    );
    setId = result.lastInsertRowId;
  });
  return setId;
}

/** Borra una serie, renumera las siguientes y borra la sesión si queda vacía. */
export async function deleteSet(db: SqlDb, setId: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ session_id: number; exercise_id: number; set_number: number }>(
      'SELECT session_id, exercise_id, set_number FROM session_sets WHERE id = ?',
      [setId],
    );
    if (!row) return;
    await db.runAsync('DELETE FROM session_sets WHERE id = ?', [setId]);
    await db.runAsync(
      'UPDATE session_sets SET set_number = set_number - 1 WHERE session_id = ? AND exercise_id = ? AND set_number > ?',
      [row.session_id, row.exercise_id, row.set_number],
    );
    const left = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM session_sets WHERE session_id = ?', [
      row.session_id,
    ]);
    if ((left?.n ?? 0) === 0) await db.runAsync('DELETE FROM sessions WHERE id = ?', [row.session_id]);
  });
}

export async function loadSetsForDate(db: SqlDb, date: IsoDate): Promise<LoggedSet[]> {
  const rows = await db.getAllAsync<{
    id: number;
    session_id: number;
    type: string;
    exercise_id: number;
    set_number: number;
    weight_kg: number | null;
    reps: number;
    rir: number | null;
    pain_0_10: number | null;
  }>(
    `SELECT ss.id, ss.session_id, s.type, ss.exercise_id, ss.set_number, ss.weight_kg, ss.reps, ss.rir, ss.pain_0_10
     FROM session_sets ss JOIN sessions s ON s.id = ss.session_id
     WHERE s.date = ? ORDER BY ss.set_number, ss.id`,
    [date],
  );
  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    sessionType: toSessionType(r.type),
    exerciseId: r.exercise_id,
    setNumber: r.set_number,
    weightKg: r.weight_kg,
    reps: r.reps,
    rir: r.rir,
    pain: r.pain_0_10,
  }));
}

export async function setSoreness(db: SqlDb, date: IsoDate, muscle: Muscle, severe: boolean): Promise<void> {
  await db.runAsync(
    severe
      ? 'INSERT OR IGNORE INTO soreness_reports (date, muscle) VALUES (?, ?)'
      : 'DELETE FROM soreness_reports WHERE date = ? AND muscle = ?',
    [date, muscle],
  );
}

export async function loadSorenessForDate(db: SqlDb, date: IsoDate): Promise<Muscle[]> {
  const rows = await db.getAllAsync<{ muscle: string }>('SELECT muscle FROM soreness_reports WHERE date = ?', [date]);
  return rows.map((r) => r.muscle);
}
