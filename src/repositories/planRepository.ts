import type { SqlDb } from '../db/sql';
import type { DayRoutine, PlanContext } from '../domain/todayPlan';
import type { Routine, Session } from '../domain/types';
import {
  routineKind,
  toBlock,
  toExercise,
  toMorningCheck,
  toRotationEntry,
  toSessionSet,
  toSessionType,
  type BlockRow,
  type ExerciseRow,
  type MorningCheckRow,
  type RotationRow,
  type RoutineExerciseRow,
  type RoutineRow,
  type SessionRow,
  type SessionSetRow,
} from './mappers';
import { getAtHomeDate, getPhysioOkCalves } from './settingsRepository';

/** La plantilla que Juan eligió cada día. */
export async function loadDayRoutines(db: SqlDb): Promise<DayRoutine[]> {
  const rows = await db.getAllAsync<{ date: string; routine_id: number }>(
    'SELECT date, routine_id FROM day_routines ORDER BY date',
    [],
  );
  return rows.map((r) => ({ date: r.date, routineId: r.routine_id }));
}

/** Elige la plantilla de ese día, o ninguna (null). */
export async function setDayRoutine(db: SqlDb, date: string, routineId: number | null): Promise<void> {
  if (routineId === null) {
    await db.runAsync('DELETE FROM day_routines WHERE date = ?', [date]);
    return;
  }
  await db.runAsync(
    'INSERT INTO day_routines (date, routine_id) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET routine_id = excluded.routine_id',
    [date, routineId],
  );
}

/** Carga todo lo que necesita `getTodayPlan`. Los datos de una persona caben en memoria. */
export async function loadPlanContext(db: SqlDb): Promise<PlanContext> {
  const [blocks, rotation, exercises, routines, sessions, morningChecks, physioOkCalves, atHomeDate, dayRoutines] =
    await Promise.all([
      db.getAllAsync<BlockRow>('SELECT * FROM blocks ORDER BY number', []),
      db.getAllAsync<RotationRow>('SELECT muscle, letter, exercise_id FROM block_rotation', []),
      db.getAllAsync<ExerciseRow>('SELECT * FROM exercises', []),
      loadRoutines(db),
      loadSessions(db),
      db.getAllAsync<MorningCheckRow>('SELECT date, joint, status FROM morning_checks', []),
      getPhysioOkCalves(db),
      getAtHomeDate(db),
      loadDayRoutines(db),
    ]);

  return {
    blocks: blocks.map(toBlock),
    rotation: rotation.map(toRotationEntry),
    exercises: exercises.map(toExercise),
    routines,
    sessions,
    morningChecks: morningChecks.map(toMorningCheck),
    physioOkCalves,
    atHomeDate,
    dayRoutines,
  };
}

export async function loadRoutines(db: SqlDb): Promise<Routine[]> {
  const [routines, items] = await Promise.all([
    db.getAllAsync<RoutineRow>('SELECT id, name, kind FROM routines ORDER BY id', []),
    db.getAllAsync<RoutineExerciseRow>(
      `SELECT id, routine_id, exercise_id, sort_order, target_sets, rep_min, rep_max, notes
       FROM routine_exercises ORDER BY sort_order, id`,
      [],
    ),
  ]);
  return routines.map((r) => ({
    id: r.id,
    name: r.name,
    kind: routineKind(r.kind),
    exercises: items
      .filter((i) => i.routine_id === r.id)
      .map((i) => ({
        id: i.id,
        exerciseId: i.exercise_id,
        sortOrder: i.sort_order,
        targetSets: i.target_sets,
        repMin: i.rep_min,
        repMax: i.rep_max,
        note: i.notes,
      })),
  }));
}

export async function loadSessions(db: SqlDb): Promise<Session[]> {
  const [sessions, sets] = await Promise.all([
    db.getAllAsync<SessionRow>('SELECT id, date, type, block_id FROM sessions ORDER BY date, id', []),
    db.getAllAsync<SessionSetRow>(
      'SELECT session_id, exercise_id, set_number, weight_kg, reps, rir, pain_0_10 FROM session_sets ORDER BY id',
      [],
    ),
  ]);
  const setsBySession = new Map<number, SessionSetRow[]>();
  for (const s of sets) {
    const list = setsBySession.get(s.session_id) ?? [];
    list.push(s);
    setsBySession.set(s.session_id, list);
  }
  return sessions.map((s) => ({
    id: s.id,
    date: s.date,
    type: toSessionType(s.type),
    blockId: s.block_id,
    sets: (setsBySession.get(s.id) ?? []).map(toSessionSet),
  }));
}
