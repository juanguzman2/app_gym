import type { Equipment, HomeOk, IsoDate, Muscle, RotationLetter, RoutineKind } from '../domain/types';

/**
 * Datos iniciales tomados del CLAUDE.md. La v2 creó las plantillas vacías;
 * la v4 las parte en Upper A/B y Lower A/B y les pone los ejercicios de la
 * rutina base (ver `SEED_V4_ROUTINES`).
 */

/** Incremento de carga por tipo de equipo (editable en Ajustes). */
export const DEFAULT_LOAD_INCREMENTS: Record<Equipment, number> = {
  mancuerna: 1,
  polea: 2.5,
  maquina: 2.5,
  barra: 2.5,
  peso_corporal: 0,
};

export interface SeedExercise {
  key: string;
  muscle: Muscle;
  letter: RotationLetter;
  name: string;
  repMin: number | null;
  repMax: number | null;
  techniqueNote: string;
  equipment: Equipment;
  /** Columna "En casa" (la usa la v4; la v2 no tenía esa columna). */
  homeOk: HomeOk;
}

export const SEED_ROTATION_EXERCISES: SeedExercise[] = [
  { key: 'hombro_lateral_A', muscle: 'hombro_lateral', letter: 'A', name: 'Elevación lateral en polea', repMin: 12, repMax: 15, techniqueNote: 'Polea a la altura de la mano; sube hasta la altura del hombro', equipment: 'polea', homeOk: 'no' },
  { key: 'hombro_lateral_B', muscle: 'hombro_lateral', letter: 'B', name: 'Elevación lateral con mancuernas', repMin: 15, repMax: 20, techniqueNote: 'Torso un poco inclinado al frente, sin balanceo', equipment: 'mancuerna', homeOk: 'si' },
  { key: 'hombro_lateral_C', muscle: 'hombro_lateral', letter: 'C', name: 'Elevación lateral en máquina', repMin: 10, repMax: 15, techniqueNote: 'Pausa de 1 s arriba', equipment: 'maquina', homeOk: 'no' },
  { key: 'hombro_lateral_D', muscle: 'hombro_lateral', letter: 'D', name: 'Y-raise en banco inclinado (pecho apoyado)', repMin: 15, repMax: 20, techniqueNote: 'Brazos en Y, peso muy ligero', equipment: 'mancuerna', homeOk: 'con_banco' },
  { key: 'biceps_A', muscle: 'biceps', letter: 'A', name: 'Curl inclinado con mancuernas', repMin: 10, repMax: 12, techniqueNote: 'Banco a 45–60°, codos atrás del torso', equipment: 'mancuerna', homeOk: 'con_banco' },
  { key: 'biceps_B', muscle: 'biceps', letter: 'B', name: 'Curl Bayesian en polea', repMin: 12, repMax: 15, techniqueNote: 'De espaldas a la polea, busca el estiramiento abajo', equipment: 'polea', homeOk: 'no' },
  { key: 'biceps_C', muscle: 'biceps', letter: 'C', name: 'Curl martillo', repMin: 8, repMax: 12, techniqueNote: 'Sin balancear el torso', equipment: 'mancuerna', homeOk: 'si' },
  { key: 'biceps_D', muscle: 'biceps', letter: 'D', name: 'Curl predicador (barra Z o máquina)', repMin: 10, repMax: 12, techniqueNote: 'Bajada de 2–3 s', equipment: 'barra', homeOk: 'no' },
  { key: 'triceps_A', muscle: 'triceps', letter: 'A', name: 'Extensión sobre la cabeza en polea', repMin: 10, repMax: 15, techniqueNote: 'Máximo estiramiento detrás de la cabeza', equipment: 'polea', homeOk: 'no' },
  { key: 'triceps_B', muscle: 'triceps', letter: 'B', name: 'Pushdown con cuerda', repMin: 12, repMax: 15, techniqueNote: 'Codos pegados, abre la cuerda abajo', equipment: 'polea', homeOk: 'no' },
  { key: 'triceps_C', muscle: 'triceps', letter: 'C', name: 'Press francés con barra Z', repMin: 8, repMax: 12, techniqueNote: 'Si molesta el codo, cambiar por B', equipment: 'barra', homeOk: 'no' },
  { key: 'triceps_D', muscle: 'triceps', letter: 'D', name: 'Flexiones cerradas', repMin: null, repMax: null, techniqueNote: 'Al fallo técnico (8–25 reps). Codos pegados al cuerpo', equipment: 'peso_corporal', homeOk: 'si' },
  { key: 'gemelos_A', muscle: 'gemelos', letter: 'A', name: 'Elevación de pie en máquina o Smith', repMin: 10, repMax: 15, techniqueNote: 'Talón solo hasta la horizontal; 2 s abajo, 1 s pausa arriba', equipment: 'maquina', homeOk: 'no' },
  { key: 'gemelos_B', muscle: 'gemelos', letter: 'B', name: 'Elevación sentado (sóleo)', repMin: 15, repMax: 20, techniqueNote: 'Sin bajar el talón por debajo de la horizontal', equipment: 'maquina', homeOk: 'no' },
  { key: 'gemelos_C', muscle: 'gemelos', letter: 'C', name: 'Elevación en prensa', repMin: 12, repMax: 15, techniqueNote: 'Rodillas casi estiradas, recorrido controlado', equipment: 'maquina', homeOk: 'no' },
  { key: 'gemelos_D', muscle: 'gemelos', letter: 'D', name: 'Elevación a una pierna con mancuerna', repMin: 10, repMax: 15, techniqueNote: 'Apoyo con una mano; empezar por la pierna más débil', equipment: 'mancuerna', homeOk: 'si' },
];

export interface SeedBlock {
  number: number;
  name: string;
  startDate: IsoDate;
  endDate: IsoDate;
  maintStartDate: IsoDate;
  maintEndDate: IsoDate;
  muscles: Muscle[];
}

export const SEED_BLOCKS: SeedBlock[] = [
  { number: 1, name: 'Hombro lateral + Bíceps', startDate: '2027-01-03', endDate: '2027-02-06', maintStartDate: '2027-02-07', maintEndDate: '2027-02-13', muscles: ['hombro_lateral', 'biceps'] },
  { number: 2, name: 'Tríceps + Gemelos', startDate: '2027-02-14', endDate: '2027-03-20', maintStartDate: '2027-03-21', maintEndDate: '2027-03-27', muscles: ['triceps', 'gemelos'] },
  { number: 3, name: 'Hombro lateral + Bíceps', startDate: '2027-03-28', endDate: '2027-05-01', maintStartDate: '2027-05-02', maintEndDate: '2027-05-08', muscles: ['hombro_lateral', 'biceps'] },
  { number: 4, name: 'Tríceps + Gemelos', startDate: '2027-05-09', endDate: '2027-06-12', maintStartDate: '2027-06-13', maintEndDate: '2027-06-19', muscles: ['triceps', 'gemelos'] },
];

/**
 * Ajustes que guardó la v2 (reglas del primer CLAUDE.md). Congelados aquí para
 * no cambiar una migración publicada; la v4 los reemplaza por las reglas
 * nuevas (`programRoutineAdjustments`).
 */
export function seedBlockAdjustments(block: SeedBlock) {
  const { muscles } = block;
  const none = { removeMuscles: [] as Muscle[], setOverrideByMuscle: {}, setDeltaByMuscle: {}, setDeltaOthers: 0 };
  const isArmShoulderBlock = muscles.some((m) => m === 'hombro_lateral' || m === 'biceps');
  const maintenance = { ...none, setOverrideByMuscle: { triceps: 3 } };
  const lower = { ...none, removeMuscles: [...muscles], setDeltaOthers: -1 };
  const upper = isArmShoulderBlock
    ? { ...none, removeMuscles: [...muscles], setDeltaByMuscle: { pecho: -1, espalda: -1 } }
    : { ...lower };
  return {
    specialization: { upper, lower },
    maintenance: { upper: maintenance, lower: maintenance },
  };
}

export interface SeedRoutine {
  name: string;
  kind: RoutineKind;
  /** 1 = lunes … 7 = domingo */
  weekdays: number[];
}

/** v2: lunes y jueves Upper; martes y viernes Lower, vacías. La v4 las parte en A y B. */
export const SEED_ROUTINES: SeedRoutine[] = [
  { name: 'Upper', kind: 'upper', weekdays: [1, 4] },
  { name: 'Lower', kind: 'lower', weekdays: [2, 5] },
];

export const SETTING_KEYS = {
  physioOkCalves: 'physio_ok_calves',
  measurementReminderWeekday: 'measurement_reminder_weekday',
  measurementReminderTime: 'measurement_reminder_time',
  lastBackupDate: 'last_backup_date',
  dietScenario: 'diet_scenario',
  atHomeDate: 'at_home_date',
  loadIncrement: (equipment: Equipment) => `load_increment_${equipment}`,
} as const;

export const SEED_SETTINGS: Record<string, string> = {
  [SETTING_KEYS.physioOkCalves]: 'false',
  [SETTING_KEYS.measurementReminderWeekday]: '6', // sábado
  [SETTING_KEYS.measurementReminderTime]: '06:00',
  ...Object.fromEntries(
    Object.entries(DEFAULT_LOAD_INCREMENTS).map(([equipment, kg]) => [
      SETTING_KEYS.loadIncrement(equipment as Equipment),
      String(kg),
    ]),
  ),
};

// ---------- v4: rutina base (Upper A/B, Lower A/B) ----------

export interface SeedGymExercise {
  name: string;
  muscle: Muscle;
  isCompound: boolean;
  equipment: Equipment;
  /** null = "máx" / al fallo técnico */
  repMin: number | null;
  repMax: number | null;
  techniqueNote: string | null;
}

/**
 * Ejercicios de la rutina base del CLAUDE.md. El músculo y "compuesto" salen
 * de las tablas por fase; el equipo es una suposición por el nombre (Juan lo
 * puede cambiar). "Curl martillo" ya existe en la rotación: se reutiliza.
 */
export const SEED_V4_EXERCISES: SeedGymExercise[] = [
  // Upper A
  { name: 'Press banca', muscle: 'pecho', isCompound: true, equipment: 'barra', repMin: 6, repMax: 8, techniqueNote: null },
  { name: 'Press inclinado mancuernas', muscle: 'pecho', isCompound: true, equipment: 'mancuerna', repMin: 8, repMax: 10, techniqueNote: null },
  { name: 'Dominadas', muscle: 'espalda', isCompound: true, equipment: 'peso_corporal', repMin: 8, repMax: 10, techniqueNote: null },
  { name: 'Remo con barra', muscle: 'espalda', isCompound: true, equipment: 'barra', repMin: 8, repMax: 10, techniqueNote: null },
  { name: 'Press militar', muscle: 'hombro', isCompound: true, equipment: 'barra', repMin: 8, repMax: 10, techniqueNote: null },
  { name: 'Elevaciones laterales cable', muscle: 'hombro_lateral', isCompound: false, equipment: 'polea', repMin: 12, repMax: 15, techniqueNote: 'Dropset al final' },
  { name: 'Curl bíceps mancuerna', muscle: 'biceps', isCompound: false, equipment: 'mancuerna', repMin: 8, repMax: 12, techniqueNote: null },
  { name: 'Extensión tríceps polea baja', muscle: 'triceps', isCompound: false, equipment: 'polea', repMin: 10, repMax: 12, techniqueNote: null },
  // Lower A
  { name: 'Sentadilla', muscle: 'cuadriceps', isCompound: true, equipment: 'barra', repMin: 6, repMax: 8, techniqueNote: null },
  { name: 'Prensa', muscle: 'cuadriceps', isCompound: true, equipment: 'maquina', repMin: 10, repMax: 12, techniqueNote: null },
  { name: 'Extensión de cuádriceps', muscle: 'cuadriceps', isCompound: false, equipment: 'maquina', repMin: 12, repMax: 15, techniqueNote: null },
  { name: 'Abductores', muscle: 'abductores', isCompound: false, equipment: 'maquina', repMin: 12, repMax: 15, techniqueNote: null },
  { name: 'Gemelo en prensa', muscle: 'gemelos', isCompound: false, equipment: 'maquina', repMin: 8, repMax: 12, techniqueNote: null },
  { name: 'Gemelo sentado', muscle: 'gemelos', isCompound: false, equipment: 'maquina', repMin: 12, repMax: 15, techniqueNote: null },
  { name: 'Crunch', muscle: 'abdomen', isCompound: false, equipment: 'polea', repMin: 12, repMax: 15, techniqueNote: null },
  { name: 'Plancha', muscle: 'abdomen', isCompound: false, equipment: 'peso_corporal', repMin: null, repMax: null, techniqueNote: 'Al máximo: anota los segundos en «Reps»' },
  { name: 'Curl femoral sentado bilateral', muscle: 'isquios', isCompound: false, equipment: 'maquina', repMin: 10, repMax: 12, techniqueNote: null },
  // Upper B
  { name: 'Press inclinado barra', muscle: 'pecho', isCompound: true, equipment: 'barra', repMin: 6, repMax: 8, techniqueNote: null },
  { name: 'Aperturas / pec deck', muscle: 'pecho', isCompound: false, equipment: 'maquina', repMin: 12, repMax: 15, techniqueNote: null },
  { name: 'Remo en máquina', muscle: 'espalda', isCompound: true, equipment: 'maquina', repMin: 10, repMax: 12, techniqueNote: null },
  { name: 'Pull-over', muscle: 'espalda', isCompound: false, equipment: 'polea', repMin: 10, repMax: 12, techniqueNote: null },
  { name: 'Deltoide posterior', muscle: 'hombro', isCompound: false, equipment: 'maquina', repMin: 15, repMax: 20, techniqueNote: null },
  { name: 'Curl martillo', muscle: 'biceps', isCompound: false, equipment: 'mancuerna', repMin: 10, repMax: 12, techniqueNote: null },
  { name: 'Tríceps sobre hombro polea', muscle: 'triceps', isCompound: false, equipment: 'polea', repMin: 10, repMax: 12, techniqueNote: null },
  // Lower B
  { name: 'Peso muerto rumano', muscle: 'isquios', isCompound: true, equipment: 'barra', repMin: 8, repMax: 10, techniqueNote: null },
  { name: 'Hip thrust', muscle: 'gluteos', isCompound: true, equipment: 'barra', repMin: 10, repMax: 12, techniqueNote: null },
  { name: 'Curl femoral sentado', muscle: 'isquios', isCompound: false, equipment: 'maquina', repMin: 10, repMax: 12, techniqueNote: null },
  { name: 'Prensa pies altos', muscle: 'isquios', isCompound: true, equipment: 'maquina', repMin: 12, repMax: 15, techniqueNote: null },
  { name: 'Gemelo de pie', muscle: 'gemelos', isCompound: false, equipment: 'maquina', repMin: 10, repMax: 15, techniqueNote: null },
  { name: 'Elevación de piernas', muscle: 'abdomen', isCompound: false, equipment: 'peso_corporal', repMin: 12, repMax: 15, techniqueNote: null },
];

export interface SeedRoutineEntry {
  /** Nombre en SEED_V4_EXERCISES */
  exercise: string;
  sets: number;
  /** Reps en esta plantilla (si difieren de las del ejercicio se guardan en la plantilla). */
  repMin: number | null;
  repMax: number | null;
  note: string | null;
}

export interface SeedV4Routine {
  name: string;
  kind: RoutineKind;
  /** 'A' toma la plantilla de la v2 (Upper/Lower); 'B' es nueva. */
  variant: 'A' | 'B';
  /** Día ISO de esta plantilla (A: lunes/martes; B: jueves/viernes). */
  weekday: number;
  entries: SeedRoutineEntry[];
}

const e = (exercise: string, sets: number, repMin: number | null, repMax: number | null, note: string | null = null): SeedRoutineEntry => ({
  exercise,
  sets,
  repMin,
  repMax,
  note,
});

/** "Rutina base actual": lunes Upper A, martes Lower A, jueves Upper B, viernes Lower B. */
export const SEED_V4_ROUTINES: SeedV4Routine[] = [
  {
    name: 'Upper A',
    kind: 'upper',
    variant: 'A',
    weekday: 1,
    entries: [
      e('Press banca', 4, 6, 8, 'Compuesto, RIR 2–3, descanso 2–3 min'),
      e('Press inclinado mancuernas', 3, 8, 10, 'Pecho superior'),
      e('Dominadas', 4, 8, 10, 'Anchura dorsal'),
      e('Remo con barra', 3, 8, 10, 'Grosor'),
      e('Press militar', 3, 8, 10, 'Deltoides anterior'),
      e('Elevaciones laterales cable', 3, 12, 15, 'Punto débil, anchura'),
      e('Curl bíceps mancuerna', 3, 8, 12, 'RIR 1–2'),
      e('Extensión tríceps polea baja', 3, 10, 12, 'RIR 1–2'),
    ],
  },
  {
    name: 'Lower A',
    kind: 'lower',
    variant: 'A',
    weekday: 2,
    entries: [
      e('Sentadilla', 4, 6, 8, 'Compuesto, descanso 2–3 min'),
      e('Prensa', 3, 10, 12, 'Volumen'),
      e('Extensión de cuádriceps', 3, 12, 15, 'Tensión en estiramiento'),
      e('Abductores', 4, 12, 15),
      e('Gemelo en prensa', 4, 8, 12, 'Punto débil'),
      e('Gemelo sentado', 3, 12, 15, 'Segundo estímulo'),
      e('Crunch', 4, 12, 15, 'Con carga'),
      e('Plancha', 3, null, null, 'Antiflexión'),
      e('Curl femoral sentado bilateral', 4, 10, 12),
    ],
  },
  {
    name: 'Upper B',
    kind: 'upper',
    variant: 'B',
    weekday: 4,
    entries: [
      e('Press inclinado barra', 4, 6, 8, 'Pecho superior, compuesto'),
      e('Aperturas / pec deck', 3, 12, 15, 'Estiramiento'),
      e('Remo en máquina', 4, 10, 12, 'Grosor'),
      e('Pull-over', 3, 10, 12, 'Estiramiento dorsal'),
      e('Elevaciones laterales cable', 3, 15, 20, 'Punto débil, más reps'),
      e('Deltoide posterior', 3, 15, 20, 'Posterior'),
      e('Curl martillo', 3, 10, 12, 'Brazo/antebrazo'),
      e('Tríceps sobre hombro polea', 3, 10, 12),
    ],
  },
  {
    name: 'Lower B',
    kind: 'lower',
    variant: 'B',
    weekday: 5,
    entries: [
      e('Peso muerto rumano', 4, 8, 10, 'Cadera, estiramiento'),
      e('Hip thrust', 3, 10, 12),
      e('Curl femoral sentado', 4, 10, 12, 'Aislamiento'),
      e('Prensa pies altos', 3, 12, 15, 'Glúteo/femoral'),
      e('Extensión de cuádriceps', 3, 12, 15),
      e('Gemelo sentado', 4, 12, 15, 'Punto débil'),
      e('Gemelo de pie', 3, 10, 15, 'Gastrocnemio'),
      e('Elevación de piernas', 4, 12, 15, 'Abdomen inferior'),
    ],
  },
];
