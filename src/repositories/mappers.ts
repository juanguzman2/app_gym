import type {
  Block,
  BlockRoutineAdjustments,
  Equipment,
  Exercise,
  MorningCheck,
  MorningStatus,
  RotationEntry,
  RotationLetter,
  RoutineKind,
  SessionSet,
  SessionType,
} from '../domain/types';

export interface ExerciseRow {
  id: number;
  name: string;
  muscle: string;
  rep_min: number | null;
  rep_max: number | null;
  technique_note: string | null;
  load_increment_kg: number;
  is_bodyweight: number;
  equipment: string | null;
}

export function toExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    muscle: row.muscle,
    repMin: row.rep_min,
    repMax: row.rep_max,
    techniqueNote: row.technique_note,
    loadIncrementKg: row.load_increment_kg,
    isBodyweight: row.is_bodyweight === 1,
    equipment: row.equipment as Equipment | null,
  };
}

export interface BlockRow {
  id: number;
  number: number;
  name: string;
  start_date: string;
  end_date: string;
  maint_start_date: string;
  maint_end_date: string;
  muscles: string;
  routine_adjustments: string;
}

export function toBlock(row: BlockRow): Block {
  return {
    id: row.id,
    number: row.number,
    name: row.name,
    startDate: row.start_date,
    endDate: row.end_date,
    maintStartDate: row.maint_start_date,
    maintEndDate: row.maint_end_date,
    muscles: JSON.parse(row.muscles) as string[],
    routineAdjustments: JSON.parse(row.routine_adjustments) as BlockRoutineAdjustments,
  };
}

export interface RotationRow {
  muscle: string;
  letter: string;
  exercise_id: number;
}

export function toRotationEntry(row: RotationRow): RotationEntry {
  return { muscle: row.muscle, letter: row.letter as RotationLetter, exerciseId: row.exercise_id };
}

export interface RoutineRow {
  id: number;
  name: string;
  kind: string;
  weekdays: string;
}

export interface RoutineExerciseRow {
  id: number;
  routine_id: number;
  exercise_id: number;
  sort_order: number;
  target_sets: number;
}

export function routineKind(kind: string): RoutineKind {
  return kind === 'lower' ? 'lower' : 'upper';
}

export interface SessionRow {
  id: number;
  date: string;
  type: string;
  block_id: number | null;
}

export interface SessionSetRow {
  session_id: number;
  exercise_id: number;
  set_number: number;
  weight_kg: number | null;
  reps: number;
  rir: number | null;
  pain_0_10: number | null;
}

export function toSessionType(type: string): SessionType {
  return type as SessionType;
}

export function toSessionSet(row: SessionSetRow): SessionSet {
  return {
    exerciseId: row.exercise_id,
    setNumber: row.set_number,
    weightKg: row.weight_kg,
    reps: row.reps,
    rir: row.rir,
    pain: row.pain_0_10,
  };
}

export interface MorningCheckRow {
  date: string;
  joint: string;
  status: string;
}

export function toMorningCheck(row: MorningCheckRow): MorningCheck {
  return { date: row.date, joint: row.joint, status: row.status as MorningStatus };
}
