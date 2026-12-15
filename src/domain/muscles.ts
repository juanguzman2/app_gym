import type { Joint, Muscle } from './types';

const MUSCLE_LABELS: Record<string, string> = {
  hombro_lateral: 'Hombro lateral',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  gemelos: 'Gemelos',
  pecho: 'Pecho',
  espalda: 'Espalda',
  hombro: 'Hombro',
  piernas: 'Piernas',
  cuadriceps: 'Cuádriceps',
  isquios: 'Isquios',
  gluteos: 'Glúteos',
  abductores: 'Abductores',
  abdomen: 'Abdomen',
};

/** Opciones del selector de músculo, en el orden en que se muestran. */
export const MUSCLE_OPTIONS: { value: Muscle; label: string }[] = Object.entries(MUSCLE_LABELS).map(
  ([value, label]) => ({ value, label }),
);

export function muscleLabel(muscle: Muscle): string {
  return MUSCLE_LABELS[muscle] ?? muscle;
}

/** Para usar dentro de una frase: "Descansa bíceps 1 día". */
export function muscleLabelLower(muscle: Muscle): string {
  return muscleLabel(muscle).toLowerCase();
}

/**
 * Articulación que se revisa en el check de la mañana para cada músculo.
 * Solo los músculos con una articulación clara; el resto no pide check.
 */
const MUSCLE_JOINT: Record<string, Joint> = {
  hombro_lateral: 'hombro',
  hombro: 'hombro',
  biceps: 'codo',
  triceps: 'codo',
  gemelos: 'aquiles',
};

export function jointForMuscle(muscle: Muscle): Joint | null {
  return MUSCLE_JOINT[muscle] ?? null;
}

const JOINT_LABELS: Record<string, string> = {
  codo: 'Codo',
  hombro: 'Hombro',
  aquiles: 'Aquiles',
};

export function jointLabel(joint: Joint): string {
  return JOINT_LABELS[joint] ?? joint;
}
