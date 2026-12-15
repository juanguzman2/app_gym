import { daysBetween } from './dates';
import { muscleLabelLower } from './muscles';
import { blockMuscleSessions, firstSetForMuscle, type ExercisesById } from './sessions';
import type { IsoDate, Muscle, Session, SessionSet } from './types';

/** Caída de repeticiones en la serie 1 que cuenta como fatiga. */
export const FATIGUE_REP_DROP = 2;
/** Sesiones seguidas con caída para disparar el aviso. */
export const FATIGUE_CONSECUTIVE_SESSIONS = 2;

export type FatigueStatus = 'ok' | 'descansar' | 'terminar_bloque';

export interface FatigueEvaluation {
  status: FatigueStatus;
  /** Fecha de la sesión que disparó el descanso (si hubo). */
  restTriggeredOn: IsoDate | null;
  /** Fecha de la sesión que disparó el fin de bloque (si hubo). */
  endTriggeredOn: IsoDate | null;
  message: string | null;
}

interface FirstSetRecord {
  date: IsoDate;
  set: SessionSet;
}

/**
 * Regla 5. Compara la serie 1 de cada sesión del músculo (en el bloque) con la
 * vez anterior del mismo ejercicio con el mismo peso. Dos sesiones seguidas
 * con caída de ≥2 reps → descansar 1 día. Si vuelve a pasar después → terminar
 * el bloque.
 */
export function detectFatigue(params: {
  muscle: Muscle;
  blockId: number;
  sessions: Session[];
  exercisesById: ExercisesById;
  date: IsoDate;
}): FatigueEvaluation {
  const { muscle, exercisesById, date } = params;
  const muscleSessions = blockMuscleSessions({ ...params, beforeDate: date });

  const history: FirstSetRecord[] = [];
  let streak = 0;
  let restTriggeredOn: IsoDate | null = null;
  let endTriggeredOn: IsoDate | null = null;

  for (const session of muscleSessions) {
    const set = firstSetForMuscle(session, muscle, exercisesById);
    if (!set) continue;

    const previous = findLast(
      history,
      (h) => h.set.exerciseId === set.exerciseId && h.set.weightKg === set.weightKg,
    );
    const dropped = previous !== null && previous.set.reps - set.reps >= FATIGUE_REP_DROP;
    streak = dropped ? streak + 1 : 0;

    if (streak >= FATIGUE_CONSECUTIVE_SESSIONS) {
      if (restTriggeredOn === null) {
        restTriggeredOn = session.date;
        streak = 0;
      } else if (endTriggeredOn === null) {
        endTriggeredOn = session.date;
      }
    }
    history.push({ date: session.date, set });
  }

  const label = muscleLabelLower(muscle);

  if (endTriggeredOn !== null) {
    return {
      status: 'terminar_bloque',
      restTriggeredOn,
      endTriggeredOn,
      message: `Termina el bloque aquí y pasa a mantenimiento (${label} sigue perdiendo repeticiones).`,
    };
  }

  const lastSession = muscleSessions.at(-1);
  const restPendingToday =
    restTriggeredOn !== null &&
    lastSession?.date === restTriggeredOn &&
    daysBetween(restTriggeredOn, date) === 1;

  if (restPendingToday) {
    return {
      status: 'descansar',
      restTriggeredOn,
      endTriggeredOn: null,
      message: `Descansa ${label} 1 día.`,
    };
  }

  return { status: 'ok', restTriggeredOn, endTriggeredOn: null, message: null };
}

function findLast<T>(items: T[], predicate: (item: T) => boolean): T | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i] as T;
    if (predicate(item)) return item;
  }
  return null;
}
