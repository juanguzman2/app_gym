import { muscleLabelLower } from './muscles';
import type { Muscle, SessionSet } from './types';

export interface SorenessEvaluation {
  lightDay: boolean;
  message: string | null;
}

/**
 * Regla 8. Con "agujetas fuertes" y sin lograr el peso de la vez anterior
 * (bajó el peso, o con el mismo peso hizo menos reps) → solo 1–2 series ligeras.
 */
export function evaluateSoreness(params: {
  muscle: Muscle;
  severeSoreness: boolean;
  previousFirstSet: SessionSet | null;
  todayFirstSet: SessionSet | null;
}): SorenessEvaluation {
  const { muscle, severeSoreness, previousFirstSet: prev, todayFirstSet: today } = params;
  if (!severeSoreness || !prev || !today) return { lightDay: false, message: null };

  const prevWeight = prev.weightKg ?? 0;
  const todayWeight = today.weightKg ?? 0;
  const missed =
    todayWeight < prevWeight || (todayWeight === prevWeight && today.reps < prev.reps);

  if (!missed) return { lightDay: false, message: null };
  return {
    lightDay: true,
    message: `Agujetas fuertes y no llegas al peso de la vez anterior: hoy solo 1–2 series ligeras de ${muscleLabelLower(muscle)}.`,
  };
}
