/**
 * Tipos del dominio. Sin React ni SQLite: los repositorios convierten las
 * filas de la base a estos tipos y las pantallas solo muestran lo que
 * devuelven las reglas.
 */

/** Fecha de calendario local (America/Bogota) en formato `yyyy-MM-dd`. */
export type IsoDate = string;

export type KnownMuscle =
  | 'hombro_lateral'
  | 'biceps'
  | 'triceps'
  | 'gemelos'
  | 'pecho'
  | 'espalda'
  | 'hombro'
  | 'piernas';

/** Conjunto abierto: Juan puede crear ejercicios con otros músculos. */
export type Muscle = KnownMuscle | (string & {});

export type RotationLetter = 'A' | 'B' | 'C' | 'D';

export type Equipment = 'mancuerna' | 'polea' | 'maquina' | 'barra' | 'peso_corporal';

export interface Exercise {
  id: number;
  name: string;
  muscle: Muscle;
  /** `null` cuando el ejercicio va "al fallo técnico". */
  repMin: number | null;
  repMax: number | null;
  techniqueNote: string | null;
  loadIncrementKg: number;
  isBodyweight: boolean;
  equipment: Equipment | null;
}

export type RoutineKind = 'upper' | 'lower';

export interface RoutineExercise {
  /** id de la fila en routine_exercises */
  id: number;
  exerciseId: number;
  sortOrder: number;
  targetSets: number;
}

export interface Routine {
  id: number;
  name: string;
  kind: RoutineKind;
  /** Días ISO: 1 = lunes … 7 = domingo. */
  weekdays: number[];
  exercises: RoutineExercise[];
}

/**
 * Cómo cambia una plantilla de upper/lower mientras hay un bloque activo.
 * - `removeMuscles`: ejercicios que se ocultan.
 * - `setOverrideByMuscle`: series fijas para ese músculo (gana sobre los deltas).
 * - `setDeltaByMuscle`: series que se suman/restan por ejercicio de ese músculo.
 * - `setDeltaOthers`: delta para el resto de ejercicios.
 */
export interface RoutineAdjustment {
  removeMuscles: Muscle[];
  setOverrideByMuscle: Record<string, number>;
  setDeltaByMuscle: Record<string, number>;
  setDeltaOthers: number;
}

export interface BlockRoutineAdjustments {
  specialization: Record<RoutineKind, RoutineAdjustment>;
  maintenance: Record<RoutineKind, RoutineAdjustment>;
}

export interface Block {
  id: number;
  number: number;
  name: string;
  startDate: IsoDate;
  endDate: IsoDate;
  maintStartDate: IsoDate;
  maintEndDate: IsoDate;
  muscles: Muscle[];
  routineAdjustments: BlockRoutineAdjustments;
}

export interface RotationEntry {
  muscle: Muscle;
  letter: RotationLetter;
  exerciseId: number;
}

export type SessionType = 'especializacion' | 'upper' | 'lower' | 'mantenimiento';

export interface SessionSet {
  exerciseId: number;
  setNumber: number;
  /** `null` en ejercicios con peso corporal. */
  weightKg: number | null;
  reps: number;
  rir: number | null;
  /** Dolor articular 0–10 durante la serie (opcional). */
  pain: number | null;
}

export interface Session {
  id: number;
  date: IsoDate;
  type: SessionType;
  blockId: number | null;
  sets: SessionSet[];
}

export type Joint = 'codo' | 'hombro' | 'aquiles' | (string & {});

export type MorningStatus = 'mejor' | 'igual' | 'peor';

export interface MorningCheck {
  date: IsoDate;
  joint: Joint;
  status: MorningStatus;
}

export interface BodyMeasurement {
  date: IsoDate;
  weightKg: number | null;
  bodyFatPct: number | null;
  armRelaxedCm: number | null;
  calfCm: number | null;
  shouldersCm: number | null;
  waistCm: number | null;
  chestCm: number | null;
  thighCm: number | null;
}
