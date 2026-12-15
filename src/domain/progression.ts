import { floorToIncrement, formatKg, roundToIncrement } from './format';
import { lastSessionWithExercise, setsForExercise } from './sessions';
import type { Exercise, IsoDate, Session, SessionSet } from './types';

/** Bajar al menos este porcentaje cuando la serie 1 no llega a rep_min (rango 5–10 %). */
const DECREASE_MIN_PCT = 0.05;

export type StartingWeightSuggestion =
  | { kind: 'elegir'; message: string }
  | { kind: 'peso_corporal'; message: string };

/** Regla 3. Sin historial no se sugiere ningún número. */
export function suggestStartingWeight(exercise: Exercise): StartingWeightSuggestion {
  if (exercise.isBodyweight) {
    return { kind: 'peso_corporal', message: 'Ejercicio con peso corporal.' };
  }
  const reps = exercise.repMin ?? exercise.repMax;
  const target = reps === null ? 'al fallo técnico' : `a ${reps} reps`;
  return {
    kind: 'elegir',
    message: `Elige un peso con el que llegues ${target} dejando 2–3 en reserva. Mejor quedarte corto que pasarte.`,
  };
}

export type WeightSuggestion =
  | { kind: 'sin_historial'; starting: StartingWeightSuggestion; lastSets: [] }
  | { kind: 'peso_corporal'; message: string; lastSets: SessionSet[] }
  | { kind: 'subir' | 'bajar' | 'mantener'; weightKg: number; message: string; lastSets: SessionSet[] };

/**
 * Regla 4. Doble progresión sobre la última vez que se hizo el ejercicio.
 * `blockWeek` es la semana del bloque de hoy (null fuera de la especialización):
 * en la semana 1 nunca se sugiere subir.
 */
export function suggestNextWeight(params: {
  exercise: Exercise;
  sessions: Session[];
  date: IsoDate;
  blockWeek: number | null;
}): WeightSuggestion {
  const { exercise, sessions, date, blockWeek } = params;
  const last = lastSessionWithExercise(sessions, exercise.id, date);
  if (!last) {
    return { kind: 'sin_historial', starting: suggestStartingWeight(exercise), lastSets: [] };
  }
  const lastSets = setsForExercise(last, exercise.id);
  const first = lastSets[0];

  if (exercise.isBodyweight || !first || first.weightKg === null) {
    return { kind: 'peso_corporal', message: 'Ejercicio con peso corporal.', lastSets };
  }

  const weight = first.weightKg;
  const { repMin, repMax, loadIncrementKg } = exercise;

  if (repMax !== null && lastSets.every((s) => s.reps >= repMax)) {
    if (blockWeek === 1) {
      return {
        kind: 'mantener',
        weightKg: weight,
        message: `Mismo peso (${formatKg(weight)} kg): en la semana 1 del bloque no se sube.`,
        lastSets,
      };
    }
    const next = roundToIncrement(weight + loadIncrementKg, loadIncrementKg);
    return {
      kind: 'subir',
      weightKg: next,
      message: `Sube a ${formatKg(next)} kg: la vez anterior llegaste a ${repMax} reps en todas las series.`,
      lastSets,
    };
  }

  if (repMin !== null && first.reps < repMin) {
    const lower = Math.max(0, floorToIncrement(weight * (1 - DECREASE_MIN_PCT), loadIncrementKg));
    return {
      kind: 'bajar',
      weightKg: lower,
      message: `Baja a ${formatKg(lower)} kg (5–10 %): la serie 1 no llegó a ${repMin} reps.`,
      lastSets,
    };
  }

  return {
    kind: 'mantener',
    weightKg: weight,
    message: `Mismo peso (${formatKg(weight)} kg): intenta sumar repeticiones.`,
    lastSets,
  };
}
