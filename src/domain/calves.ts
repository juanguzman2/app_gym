import { isWithin } from './dates';
import { PAIN_THRESHOLD } from './program';
import { sortBlocks } from './blocks';
import { setsForMuscle, type ExercisesById } from './sessions';
import type { Block, IsoDate, MorningCheck, Session } from './types';

const CALVES = 'gemelos';
const ACHILLES = 'aquiles';

export type CalvesSchedule = 'diario' | 'alternos';

export interface CalvesEvaluation {
  status: 'sin_visto_bueno' | 'retirados' | 'activos';
  schedule: CalvesSchedule;
  message: string | null;
}

export const CALVES_NO_PHYSIO_MESSAGE = 'Pide el visto bueno de tu fisio para empezar los gemelos';
export const CALVES_REMOVED_MESSAGE = 'Coméntaselo a tu fisio';

/**
 * Regla 7. Gemelos y tendón de Aquiles.
 * - Sin visto bueno del fisio no aparecen en el plan.
 * - Dolor > 3/10 en gemelos o check de Aquiles "peor" → se quitan del bloque.
 * - El primer bloque de gemelos va en días alternos. Los siguientes van a
 *   diario solo si el bloque de gemelos anterior se entrenó y terminó limpio.
 */
export function evaluateCalves(params: {
  block: Block;
  blocks: Block[];
  physioOkCalves: boolean;
  sessions: Session[];
  exercisesById: ExercisesById;
  morningChecks: MorningCheck[];
  date: IsoDate;
}): CalvesEvaluation {
  const { block, blocks, physioOkCalves, sessions, exercisesById, morningChecks, date } = params;
  const schedule = calvesScheduleForBlock({ block, blocks, sessions, exercisesById, morningChecks });

  if (!physioOkCalves) {
    return { status: 'sin_visto_bueno', schedule, message: CALVES_NO_PHYSIO_MESSAGE };
  }

  const problem = hadAchillesProblem({
    block,
    sessions: sessions.filter((s) => s.date < date),
    exercisesById,
    morningChecks: morningChecks.filter((c) => c.date <= date),
    until: date,
  });
  if (problem) {
    return { status: 'retirados', schedule, message: CALVES_REMOVED_MESSAGE };
  }

  return { status: 'activos', schedule, message: null };
}

export function calvesScheduleForBlock(params: {
  block: Block;
  blocks: Block[];
  sessions: Session[];
  exercisesById: ExercisesById;
  morningChecks: MorningCheck[];
}): CalvesSchedule {
  const { block, blocks, sessions, exercisesById, morningChecks } = params;
  const previous = sortBlocks(blocks)
    .filter((b) => b.number < block.number && b.muscles.includes(CALVES))
    .at(-1);
  if (!previous) return 'alternos';

  const trainedInPrevious = sessions.some(
    (s) => s.blockId === previous.id && setsForMuscle(s, CALVES, exercisesById).length > 0,
  );
  if (!trainedInPrevious) return 'alternos';

  const problem = hadAchillesProblem({
    block: previous,
    sessions,
    exercisesById,
    morningChecks,
    until: previous.maintEndDate,
  });
  return problem ? 'alternos' : 'diario';
}

/** ¿Alguna serie de gemelos con dolor > 3 o algún check de Aquiles "peor" en el bloque? */
function hadAchillesProblem(params: {
  block: Block;
  sessions: Session[];
  exercisesById: ExercisesById;
  morningChecks: MorningCheck[];
  until: IsoDate;
}): boolean {
  const { block, sessions, exercisesById, morningChecks, until } = params;
  const painful = sessions.some(
    (s) =>
      s.blockId === block.id &&
      setsForMuscle(s, CALVES, exercisesById).some(
        (set) => set.pain !== null && set.pain > PAIN_THRESHOLD,
      ),
  );
  if (painful) return true;
  return morningChecks.some(
    (c) => c.joint === ACHILLES && c.status === 'peor' && isWithin(c.date, block.startDate, until),
  );
}
