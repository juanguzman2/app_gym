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
  | 'piernas'
  | 'cuadriceps'
  | 'isquios'
  | 'gluteos'
  | 'abductores'
  | 'abdomen';

/** Conjunto abierto: Juan puede crear ejercicios con otros músculos. */
export type Muscle = KnownMuscle | (string & {});

export type RotationLetter = 'A' | 'B' | 'C' | 'D';

export type Equipment = 'mancuerna' | 'polea' | 'maquina' | 'barra' | 'peso_corporal';

/** ¿Se puede hacer en casa con mancuernas? ('con_banco' = si hay banco). */
export type HomeOk = 'si' | 'no' | 'con_banco';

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
  /** Compuesto: en los bloques de especialización resta 1 serie. */
  isCompound: boolean;
  homeOk: HomeOk;
  equipment: Equipment | null;
}

export type RoutineKind = 'upper' | 'lower';

export interface RoutineExercise {
  /** id de la fila en routine_exercises */
  id: number;
  exerciseId: number;
  sortOrder: number;
  targetSets: number;
  /**
   * Reps de este ejercicio en esta plantilla cuando no son las del ejercicio
   * (ej. elevaciones laterales 12–15 en Upper A y 15–20 en Upper B).
   * `null` en las dos = usa las del ejercicio.
   */
  repMin: number | null;
  repMax: number | null;
  /** Nota del ejercicio en esta plantilla ("compuesto, RIR 2–3…"). */
  note: string | null;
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
 * - `setDeltaCompound`: delta para los compuestos (sin delta por músculo).
 * - `setDeltaOthers`: delta para el resto (aislamientos).
 */
export interface RoutineAdjustment {
  removeMuscles: Muscle[];
  setOverrideByMuscle: Record<string, number>;
  setDeltaByMuscle: Record<string, number>;
  setDeltaCompound: number;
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
