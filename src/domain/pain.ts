import { addDaysIso } from './dates';
import { jointForMuscle } from './muscles';
import { PAIN_THRESHOLD } from './program';
import {
  blockMuscleSessions,
  setsForMuscle,
  type ExercisesById,
} from './sessions';
import type { IsoDate, Joint, MorningCheck, MorningStatus, Muscle, Session } from './types';

/** Días con dolor problemático necesarios para pasar a días alternos. */
export const PAIN_DAYS_FOR_ALTERNATE = 2;

export interface MusclePainDay {
  date: IsoDate;
  exerciseIds: number[];
  maxPain: number | null;
  /** Check de la mañana siguiente para la articulación del músculo. */
  nextMorning: MorningStatus | null;
  /** Dolor > 3/10 o amaneció "peor". */
  bad: boolean;
}

export interface PainEvaluation {
  days: MusclePainDay[];
  /** La última sesión fue problemática: hoy otro ejercicio y la mitad de series. */
  adjustNextSession: { avoidExerciseIds: number[] } | null;
  /** Se repitió en 2 días: días alternos por el resto del bloque. */
  alternateDays: boolean;
}

export function morningStatusFor(
  checks: MorningCheck[],
  date: IsoDate,
  joint: Joint | null,
): MorningStatus | null {
  if (joint === null) return null;
  return checks.find((c) => c.date === date && c.joint === joint)?.status ?? null;
}

/**
 * Regla 6. Hasta 3/10 es aceptable si al día siguiente amaneció "igual" o
 * "mejor". Si pasa de 3/10 o amaneció "peor", la próxima sesión del músculo
 * usa otro ejercicio y la mitad de series. Si pasa 2 días, días alternos por
 * el resto del bloque.
 */
export function evaluatePain(params: {
  muscle: Muscle;
  blockId: number;
  sessions: Session[];
  exercisesById: ExercisesById;
  morningChecks: MorningCheck[];
  date: IsoDate;
}): PainEvaluation {
  const { muscle, exercisesById, morningChecks, date } = params;
  const joint = jointForMuscle(muscle);
  const muscleSessions = blockMuscleSessions({ ...params, beforeDate: date });

  const days: MusclePainDay[] = muscleSessions.map((session) => {
    const sets = setsForMuscle(session, muscle, exercisesById);
    const pains = sets.map((s) => s.pain).filter((p): p is number => p !== null);
    const maxPain = pains.length > 0 ? Math.max(...pains) : null;
    const nextMorning = morningStatusFor(morningChecks, addDaysIso(session.date, 1), joint);
    return {
      date: session.date,
      exerciseIds: [...new Set(sets.map((s) => s.exerciseId))],
      maxPain,
      nextMorning,
      bad: (maxPain !== null && maxPain > PAIN_THRESHOLD) || nextMorning === 'peor',
    };
  });

  const last = days.at(-1);
  const badDays = days.filter((d) => d.bad).length;

  return {
    days,
    adjustNextSession: last?.bad ? { avoidExerciseIds: last.exerciseIds } : null,
    alternateDays: badDays >= PAIN_DAYS_FOR_ALTERNATE,
  };
}

/**
 * Articulaciones para el check "¿cómo amaneciste?" de hoy: las que tuvieron
 * dolor registrado (> 0) ayer y todavía no tienen check hoy.
 */
export function pendingMorningChecks(params: {
  date: IsoDate;
  sessions: Session[];
  exercisesById: ExercisesById;
  morningChecks: MorningCheck[];
}): Joint[] {
  const { date, sessions, exercisesById, morningChecks } = params;
  const yesterday = addDaysIso(date, -1);
  const joints = new Set<Joint>();
  for (const session of sessions) {
    if (session.date !== yesterday) continue;
    for (const set of session.sets) {
      if (set.pain === null || set.pain <= 0) continue;
      const exercise = exercisesById.get(set.exerciseId);
      const joint = exercise ? jointForMuscle(exercise.muscle) : null;
      if (joint !== null) joints.add(joint);
    }
  }
  return [...joints].filter((j) => morningStatusFor(morningChecks, date, j) === null);
}

/** ¿Hubo series de ese músculo en esa fecha (cualquier tipo de sesión)? */
export function trainedOn(params: {
  muscle: Muscle;
  date: IsoDate;
  sessions: Session[];
  exercisesById: ExercisesById;
}): boolean {
  const { muscle, date, sessions, exercisesById } = params;
  return sessions.some(
    (s) => s.date === date && setsForMuscle(s, muscle, exercisesById).length > 0,
  );
}
