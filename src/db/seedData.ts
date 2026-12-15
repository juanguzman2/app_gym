import { programRoutineAdjustments } from '../domain/routineAdjustments';
import type { Equipment, IsoDate, Muscle, RotationLetter, RoutineKind } from '../domain/types';

/**
 * Datos iniciales tomados del CLAUDE.md. Los ejercicios del upper/lower NO
 * están aquí a propósito: las plantillas empiezan vacías y Juan las llena
 * desde la app.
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
}

export const SEED_ROTATION_EXERCISES: SeedExercise[] = [
  { key: 'hombro_lateral_A', muscle: 'hombro_lateral', letter: 'A', name: 'Elevación lateral en polea', repMin: 12, repMax: 15, techniqueNote: 'Polea a la altura de la mano; sube hasta la altura del hombro', equipment: 'polea' },
  { key: 'hombro_lateral_B', muscle: 'hombro_lateral', letter: 'B', name: 'Elevación lateral con mancuernas', repMin: 15, repMax: 20, techniqueNote: 'Torso un poco inclinado al frente, sin balanceo', equipment: 'mancuerna' },
  { key: 'hombro_lateral_C', muscle: 'hombro_lateral', letter: 'C', name: 'Elevación lateral en máquina', repMin: 10, repMax: 15, techniqueNote: 'Pausa de 1 s arriba', equipment: 'maquina' },
  { key: 'hombro_lateral_D', muscle: 'hombro_lateral', letter: 'D', name: 'Y-raise en banco inclinado (pecho apoyado)', repMin: 15, repMax: 20, techniqueNote: 'Brazos en Y, peso muy ligero', equipment: 'mancuerna' },
  { key: 'biceps_A', muscle: 'biceps', letter: 'A', name: 'Curl inclinado con mancuernas', repMin: 10, repMax: 12, techniqueNote: 'Banco a 45–60°, codos atrás del torso', equipment: 'mancuerna' },
  { key: 'biceps_B', muscle: 'biceps', letter: 'B', name: 'Curl Bayesian en polea', repMin: 12, repMax: 15, techniqueNote: 'De espaldas a la polea, busca el estiramiento abajo', equipment: 'polea' },
  { key: 'biceps_C', muscle: 'biceps', letter: 'C', name: 'Curl martillo', repMin: 8, repMax: 12, techniqueNote: 'Sin balancear el torso', equipment: 'mancuerna' },
  { key: 'biceps_D', muscle: 'biceps', letter: 'D', name: 'Curl predicador (barra Z o máquina)', repMin: 10, repMax: 12, techniqueNote: 'Bajada de 2–3 s', equipment: 'barra' },
  { key: 'triceps_A', muscle: 'triceps', letter: 'A', name: 'Extensión sobre la cabeza en polea', repMin: 10, repMax: 15, techniqueNote: 'Máximo estiramiento detrás de la cabeza', equipment: 'polea' },
  { key: 'triceps_B', muscle: 'triceps', letter: 'B', name: 'Pushdown con cuerda', repMin: 12, repMax: 15, techniqueNote: 'Codos pegados, abre la cuerda abajo', equipment: 'polea' },
  { key: 'triceps_C', muscle: 'triceps', letter: 'C', name: 'Press francés con barra Z', repMin: 8, repMax: 12, techniqueNote: 'Si molesta el codo, cambiar por B', equipment: 'barra' },
  { key: 'triceps_D', muscle: 'triceps', letter: 'D', name: 'Flexiones cerradas', repMin: null, repMax: null, techniqueNote: 'Al fallo técnico (8–25 reps). Codos pegados al cuerpo', equipment: 'peso_corporal' },
  { key: 'gemelos_A', muscle: 'gemelos', letter: 'A', name: 'Elevación de pie en máquina o Smith', repMin: 10, repMax: 15, techniqueNote: 'Talón solo hasta la horizontal; 2 s abajo, 1 s pausa arriba', equipment: 'maquina' },
  { key: 'gemelos_B', muscle: 'gemelos', letter: 'B', name: 'Elevación sentado (sóleo)', repMin: 15, repMax: 20, techniqueNote: 'Sin bajar el talón por debajo de la horizontal', equipment: 'maquina' },
  { key: 'gemelos_C', muscle: 'gemelos', letter: 'C', name: 'Elevación en prensa', repMin: 12, repMax: 15, techniqueNote: 'Rodillas casi estiradas, recorrido controlado', equipment: 'maquina' },
  { key: 'gemelos_D', muscle: 'gemelos', letter: 'D', name: 'Elevación a una pierna con mancuerna', repMin: 10, repMax: 15, techniqueNote: 'Apoyo con una mano; empezar por la pierna más débil', equipment: 'mancuerna' },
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

export function seedBlockAdjustments(block: SeedBlock) {
  return programRoutineAdjustments(block.muscles);
}

export interface SeedRoutine {
  name: string;
  kind: RoutineKind;
  /** 1 = lunes … 7 = domingo */
  weekdays: number[];
}

/** Lunes y jueves Upper; martes y viernes Lower. Plantillas vacías. */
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
