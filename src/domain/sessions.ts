import type { Exercise, IsoDate, Muscle, Session, SessionSet } from './types';

export type ExercisesById = ReadonlyMap<number, Exercise>;

export function indexExercises(exercises: Exercise[]): Map<number, Exercise> {
  return new Map(exercises.map((e) => [e.id, e]));
}

export function setsForMuscle(
  session: Session,
  muscle: Muscle,
  exercisesById: ExercisesById,
): SessionSet[] {
  return session.sets.filter((s) => exercisesById.get(s.exerciseId)?.muscle === muscle);
}

export function sessionHasMuscle(
  session: Session,
  muscle: Muscle,
  exercisesById: ExercisesById,
): boolean {
  return setsForMuscle(session, muscle, exercisesById).length > 0;
}

/** Orden cronológico estable (fecha y luego id). */
export function sortSessions(sessions: Session[]): Session[] {
  return [...sessions].sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
}

/** Sesiones de especialización de un bloque que tienen series de ese músculo, antes de `beforeDate`. */
export function blockMuscleSessions(params: {
  muscle: Muscle;
  blockId: number;
  sessions: Session[];
  exercisesById: ExercisesById;
  beforeDate: IsoDate;
}): Session[] {
  const { muscle, blockId, sessions, exercisesById, beforeDate } = params;
  return sortSessions(
    sessions.filter(
      (s) =>
        s.type === 'especializacion' &&
        s.blockId === blockId &&
        s.date < beforeDate &&
        sessionHasMuscle(s, muscle, exercisesById),
    ),
  );
}

/**
 * Primera serie del músculo en la sesión: la de menor número de serie del
 * primer ejercicio registrado para ese músculo.
 */
export function firstSetForMuscle(
  session: Session,
  muscle: Muscle,
  exercisesById: ExercisesById,
): SessionSet | null {
  const sets = setsForMuscle(session, muscle, exercisesById);
  const first = sets[0];
  if (!first) return null;
  return sets
    .filter((s) => s.exerciseId === first.exerciseId)
    .reduce((min, s) => (s.setNumber < min.setNumber ? s : min), first);
}

/** Series de un ejercicio en la sesión, ordenadas por número de serie. */
export function setsForExercise(session: Session, exerciseId: number): SessionSet[] {
  return session.sets
    .filter((s) => s.exerciseId === exerciseId)
    .sort((a, b) => a.setNumber - b.setNumber);
}

/** La última sesión (antes de `beforeDate`) en la que se hizo ese ejercicio. */
export function lastSessionWithExercise(
  sessions: Session[],
  exerciseId: number,
  beforeDate: IsoDate,
): Session | null {
  const candidates = sortSessions(
    sessions.filter((s) => s.date < beforeDate && s.sets.some((x) => x.exerciseId === exerciseId)),
  );
  return candidates.at(-1) ?? null;
}
