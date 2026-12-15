import { CALVES_REMOVED_MESSAGE } from './calves';
import { muscleLabelLower } from './muscles';
import { PAIN_THRESHOLD, type RirTarget } from './program';
import { suggestNextWeight, type WeightSuggestion } from './progression';
import { lastSessionWithExercise, setsForExercise } from './sessions';
import type { TodayPlan } from './todayPlan';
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
  reasons: string[];
}

export interface WorkoutSection {
  key: 'especializacion' | 'gym';
  title: string;
  sessionType: SessionType;
  blockId: number | null;
  exercises: WorkoutExercise[];
}

/**
 * Convierte el plan de hoy en la sesión que se registra en Entrenar: qué
 * ejercicios, cuántas series, RIR objetivo y el peso sugerido (regla 4).
 */
export function buildWorkout(plan: TodayPlan, sessions: Session[]): WorkoutSection[] {
  const sections: WorkoutSection[] = [];
  const suggest = (exercise: Exercise) =>
    suggestNextWeight({ exercise, sessions, date: plan.date, blockWeek: plan.week });
  const previous = (exercise: Exercise) => {
    const last = lastSessionWithExercise(sessions, exercise.id, plan.date);
    return last ? { date: last.date, sets: setsForExercise(last, exercise.id) } : null;
  };

  const specialization = plan.specialization.filter((s) => s.status === 'toca' && s.exercise);
  if (specialization.length > 0 && plan.block) {
    sections.push({
      key: 'especializacion',
      title: `Especialización · semana ${plan.week}`,
      sessionType: 'especializacion',
      blockId: plan.block.id,
      exercises: specialization.map((s) => {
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
          reasons: s.reasons,
        };
      }),
    });
  }

  if (plan.gym && plan.gym.exercises.length > 0) {
    sections.push({
      key: 'gym',
      title: plan.gym.routine.name,
      sessionType: plan.gym.routine.kind,
      blockId: plan.block?.id ?? null,
      exercises: plan.gym.exercises.map((e) => ({
        exercise: e.exercise,
        muscle: e.exercise.muscle,
        letter: null,
        targetSets: e.sets,
        rirTarget: e.rirTarget,
        suggestion: suggest(e.exercise),
        previous: previous(e.exercise),
        allowsSoreness: false,
        reasons: [],
      })),
    });
  }
  return sections;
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
