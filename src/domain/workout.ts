import { CALVES_REMOVED_MESSAGE } from './calves';
import { muscleLabelLower } from './muscles';
import { PAIN_THRESHOLD, type RirTarget } from './program';
import { suggestNextWeight, type WeightSuggestion } from './progression';
import { lastSessionWithExercise, setsForExercise } from './sessions';
import { specializationPlacement, type Placement, type SpecializationItem, type TodayPlan } from './todayPlan';
import type { Exercise, IsoDate, Muscle, RotationLetter, Session, SessionSet, SessionType } from './types';

export interface WorkoutExercise {
  exercise: Exercise;
  muscle: Muscle;
  letter: RotationLetter | null;
  targetSets: number;
  rirTarget: RirTarget | null;
  suggestion: WeightSuggestion;
  /** La última vez que hizo este ejercicio (antes de hoy). */
  previous: { date: IsoDate; sets: SessionSet[] } | null;
  /** Solo especialización: se puede marcar "agujetas fuertes" (regla 8). */
  allowsSoreness: boolean;
  /** Nota del ejercicio en la plantilla ("compuesto, RIR 2–3…"). */
  note: string | null;
  reasons: string[];
}

export interface WorkoutSection {
  /** Especialización al inicio, plantilla del día y especialización al final. */
  key: 'especializacion' | 'gym' | 'especializacion_final';
  title: string;
  sessionType: SessionType;
  blockId: number | null;
  /** Se entrena en casa (se anota en la sesión). */
  atHome: boolean;
  exercises: WorkoutExercise[];
}

/**
 * Convierte el plan de hoy en la sesión que se registra en Entrenar: qué
 * ejercicios, cuántas series, RIR objetivo y el peso sugerido (regla 4).
 * Con plantilla, la especialización se parte según el "orden dentro de la
 * sesión": hombro lateral y gemelos antes, bíceps y tríceps (upper) después.
 */
export function buildWorkout(plan: TodayPlan, sessions: Session[]): WorkoutSection[] {
  const suggest = (exercise: Exercise) =>
    suggestNextWeight({ exercise, sessions, date: plan.date, blockWeek: plan.week });
  const previous = (exercise: Exercise) => {
    const last = lastSessionWithExercise(sessions, exercise.id, plan.date);
    return last ? { date: last.date, sets: setsForExercise(last, exercise.id) } : null;
  };

  const gym: WorkoutSection | null =
    plan.gym && plan.gym.exercises.length > 0
      ? {
          key: 'gym',
          title: plan.gym.routine.name,
          sessionType: plan.gym.routine.kind,
          blockId: plan.block?.id ?? null,
          atHome: false,
          exercises: plan.gym.exercises.map((e) => ({
            exercise: e.exercise,
            muscle: e.exercise.muscle,
            letter: null,
            targetSets: e.sets,
            rirTarget: e.rirTarget,
            suggestion: suggest(e.exercise),
            previous: previous(e.exercise),
            allowsSoreness: false,
            note: e.note,
            reasons: [],
          })),
        }
      : null;

  const specialization = plan.specialization.filter((s) => s.status === 'toca' && s.exercise);
  const specializationSection = (
    key: 'especializacion' | 'especializacion_final',
    items: SpecializationItem[],
    when: string,
  ): WorkoutSection[] =>
    items.length > 0 && plan.block
      ? [
          {
            key,
            title: `Especialización · semana ${plan.week}${when}`,
            sessionType: 'especializacion',
            blockId: plan.block.id,
            atHome: plan.atHome,
            exercises: items.map((s) => {
              const exercise = s.exercise as Exercise;
              return {
                exercise,
                muscle: s.muscle,
                letter: s.letter,
                targetSets: s.sets,
                rirTarget: s.rirTarget,
                suggestion: suggest(exercise),
                previous: previous(exercise),
                allowsSoreness: true,
                note: null,
                reasons: s.reasons,
              };
            }),
          },
        ]
      : [];

  if (!gym) return specializationSection('especializacion', specialization, '');

  const placed = (placement: Placement) =>
    specialization.filter((s) => specializationPlacement(s.muscle, plan.gym?.routine ?? null) === placement);
  const first = placed('inicio');
  const last = placed('final');
  return [
    ...specializationSection('especializacion', first, ` · antes de ${gym.title}`),
    gym,
    ...specializationSection('especializacion_final', last, ` · después de ${gym.title}`),
  ];
}

/** Peso para prellenar la próxima serie: el de la última serie de hoy o el sugerido. */
export function defaultWeightForNextSet(
  suggestion: WeightSuggestion,
  todaySets: Pick<SessionSet, 'weightKg'>[],
): number | null {
  const last = todaySets.at(-1);
  if (last) return last.weightKg;
  if (suggestion.kind === 'subir' || suggestion.kind === 'bajar' || suggestion.kind === 'mantener') {
    return suggestion.weightKg;
  }
  return null;
}

/** Texto de la sugerencia de peso para mostrar en la tarjeta del ejercicio. */
export function describeSuggestion(suggestion: WeightSuggestion): string {
  return suggestion.kind === 'sin_historial' ? suggestion.starting.message : suggestion.message;
}

/**
 * Aviso al guardar una serie con dolor por encima del umbral (reglas 6 y 7).
 * Solo para los músculos de la especialización, que son los que vigila el motor.
 */
export function painWarning(params: { muscle: Muscle; pain: number | null; specialization: boolean }): string | null {
  const { muscle, pain, specialization } = params;
  if (!specialization || pain === null || pain <= PAIN_THRESHOLD) return null;
  if (muscle === 'gemelos') {
    return `Dolor de ${pain}/10 en gemelos: se quitan del bloque. ${CALVES_REMOVED_MESSAGE}.`;
  }
  return `Dolor de ${pain}/10 (más de ${PAIN_THRESHOLD}): la próxima sesión de ${muscleLabelLower(muscle)} usará otro ejercicio y la mitad de series.`;
}
