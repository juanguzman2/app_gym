import { findBlockPosition, programEndDate, programStartDate, type Phase } from './blocks';
import { evaluateCalves, type CalvesSchedule } from './calves';
import { addDaysIso, formatDisplayDate, isoWeekday } from './dates';
import { detectFatigue } from './fatigue';
import { muscleLabel, muscleLabelLower } from './muscles';
import { evaluatePain, pendingMorningChecks, trainedOn } from './pain';
import {
  halveSets,
  MAINTENANCE_RIR,
  rirTargetForWeek,
  setsPerDayForWeek,
  type RirTarget,
} from './program';
import { nextRotationLetter, pickRotationExercise } from './rotation';
import {
  applyRoutineAdjustment,
  gymAdjustment,
  hasAdjustment,
  type PlannedExercise,
} from './routineAdjustments';
import { indexExercises, type ExercisesById } from './sessions';
import type {
  Block,
  Exercise,
  IsoDate,
  Joint,
  MorningCheck,
  Muscle,
  Routine,
  RotationEntry,
  RotationLetter,
  Session,
} from './types';

export interface PlanContext {
  blocks: Block[];
  rotation: RotationEntry[];
  exercises: Exercise[];
  routines: Routine[];
  sessions: Session[];
  morningChecks: MorningCheck[];
  physioOkCalves: boolean;
  /** Día en que Juan marcó "Hoy entreno en casa" (solo vale ese día). */
  atHomeDate: IsoDate | null;
  /** Plantilla que Juan eligió cada día. Sin elección, ese día no hay plantilla. */
  dayRoutines: DayRoutine[];
}

/** La plantilla que Juan eligió para un día. */
export interface DayRoutine {
  date: IsoDate;
  routineId: number;
}

/** Qué plantilla hace hoy: la elige Juan; la app solo sugiere la que sigue. */
export interface RoutineChoice {
  options: Routine[];
  chosen: Routine | null;
  /** La que sigue en el orden de las plantillas (solo una sugerencia). */
  suggested: Routine | null;
}

/**
 * - `toca`: hay que entrenarlo hoy.
 * - `descanso`: hoy no (días alternos o descanso por fatiga).
 * - `retirado`: quitado del bloque (Aquiles).
 * - `bloqueado`: no puede empezar (falta el visto bueno del fisio o la rotación).
 */
export type SpecializationStatus = 'toca' | 'descanso' | 'retirado' | 'bloqueado';

export interface SpecializationItem {
  muscle: Muscle;
  status: SpecializationStatus;
  schedule: CalvesSchedule;
  letter: RotationLetter | null;
  exercise: Exercise | null;
  sets: number;
  rirTarget: RirTarget | null;
  reasons: string[];
}

export type NoticeCode =
  | 'programa_no_empieza'
  | 'programa_terminado'
  | 'mantenimiento'
  | 'fatiga_descanso'
  | 'fatiga_terminar_bloque'
  | 'dolor_ajuste'
  | 'dolor_dias_alternos'
  | 'gemelos_sin_fisio'
  | 'gemelos_retirados'
  | 'rotacion_incompleta'
  | 'sin_variante_casa'
  | 'plantilla_vacia';

export type NoticeLevel = 'info' | 'aviso' | 'alerta';

export interface Notice {
  code: NoticeCode;
  level: NoticeLevel;
  message: string;
  muscle?: Muscle;
  action?: 'adelantar_mantenimiento' | 'confirmar_fisio' | 'editar_plantilla';
}

export interface GymExercise extends PlannedExercise {
  rirTarget: RirTarget | null;
}

export interface GymPlan {
  routine: Routine;
  /** true si el bloque cambió la plantilla (especialización o mantenimiento). */
  adjusted: boolean;
  exercises: GymExercise[];
}

/**
 * - `gym`: Juan eligió una plantilla (con o sin especialización).
 * - `solo_especializacion`: día del bloque sin plantilla.
 * - `descanso`: ni plantilla ni especialización.
 */
export type DayKind = 'gym' | 'solo_especializacion' | 'descanso';

export interface TodayPlan {
  date: IsoDate;
  phase: Phase;
  block: Block | null;
  week: number | null;
  dayKind: DayKind;
  routineChoice: RoutineChoice;
  /** "Hoy entreno en casa": solo en días de solo especialización. */
  atHome: boolean;
  specialization: SpecializationItem[];
  gym: GymPlan | null;
  notices: Notice[];
  /** Articulaciones para "¿cómo amaneciste?" (ayer hubo dolor registrado). */
  pendingMorningChecks: Joint[];
}

/** Regla 1. Qué toca hoy. */
export function getTodayPlan(date: IsoDate, ctx: PlanContext): TodayPlan {
  const exercisesById = indexExercises(ctx.exercises);
  const { phase, block, week } = findBlockPosition(date, ctx.blocks);
  const notices: Notice[] = [];
  const isSpecialization = phase === 'especializacion' && block !== null && week !== null;
  const routine = chosenRoutine(date, ctx.routines, ctx.dayRoutines);
  const dayKind: DayKind = routine ? 'gym' : isSpecialization ? 'solo_especializacion' : 'descanso';
  const atHome = dayKind === 'solo_especializacion' && ctx.atHomeDate === date;

  const specialization =
    isSpecialization && block && week !== null
      ? block.muscles.map((muscle) =>
          planMuscle({ muscle, block, week, date, atHome, ctx, exercisesById, notices }),
        )
      : [];

  if (phase === 'mantenimiento' && block) {
    notices.push({
      code: 'mantenimiento',
      level: 'info',
      message: `Semana de mantenimiento del bloque ${block.number}: upper/lower normal, 1–2 en reserva.`,
    });
  }
  if (phase === 'fuera') {
    const start = programStartDate(ctx.blocks);
    const end = programEndDate(ctx.blocks);
    if (start && date < start) {
      notices.push({
        code: 'programa_no_empieza',
        level: 'info',
        message: `El programa de especialización empieza el ${formatDisplayDate(start)}.`,
      });
    } else if (end && date > end) {
      notices.push({
        code: 'programa_terminado',
        level: 'info',
        message: 'Terminaste el programa de especialización: revisa la evaluación final.',
      });
    }
  }

  const gym = routine ? planGym({ routine, phase, block, ctx, exercisesById, notices }) : null;

  return {
    date,
    phase,
    block,
    week,
    dayKind,
    routineChoice: {
      options: ctx.routines,
      chosen: routine,
      suggested: suggestedRoutine(date, ctx.routines, ctx.dayRoutines),
    },
    atHome,
    specialization,
    gym,
    notices,
    pendingMorningChecks: pendingMorningChecks({
      date,
      sessions: ctx.sessions,
      exercisesById,
      morningChecks: ctx.morningChecks,
    }),
  };
}

function planMuscle(params: {
  muscle: Muscle;
  block: Block;
  week: number;
  date: IsoDate;
  atHome: boolean;
  ctx: PlanContext;
  exercisesById: ExercisesById;
  notices: Notice[];
}): SpecializationItem {
  const { muscle, block, week, date, atHome, ctx, exercisesById, notices } = params;
  const history = { muscle, blockId: block.id, sessions: ctx.sessions, exercisesById };
  const reasons: string[] = [];
  let schedule: CalvesSchedule = 'diario';
  const item = (
    status: SpecializationStatus,
    rest: Partial<SpecializationItem> = {},
  ): SpecializationItem => ({
    muscle,
    status,
    schedule,
    letter: null,
    exercise: null,
    sets: 0,
    rirTarget: null,
    reasons,
    ...rest,
  });

  if (muscle === 'gemelos') {
    const calves = evaluateCalves({
      block,
      blocks: ctx.blocks,
      physioOkCalves: ctx.physioOkCalves,
      sessions: ctx.sessions,
      exercisesById,
      morningChecks: ctx.morningChecks,
      date,
    });
    schedule = calves.schedule;
    if (calves.status === 'sin_visto_bueno') {
      notices.push({
        code: 'gemelos_sin_fisio',
        level: 'aviso',
        message: calves.message ?? '',
        muscle,
        action: 'confirmar_fisio',
      });
      return item('bloqueado');
    }
    if (calves.status === 'retirados') {
      notices.push({
        code: 'gemelos_retirados',
        level: 'alerta',
        message: `Gemelos fuera del bloque por molestias en el Aquiles. ${calves.message ?? ''}`.trim(),
        muscle,
      });
      return item('retirado');
    }
    if (schedule === 'alternos') reasons.push('Gemelos en días alternos en este bloque.');
  }

  // La regla 7 (Aquiles) reemplaza a la regla general de dolor para los gemelos.
  const pain =
    muscle === 'gemelos'
      ? null
      : evaluatePain({ ...history, morningChecks: ctx.morningChecks, date });

  if (pain?.alternateDays) {
    schedule = 'alternos';
    reasons.push('Dolor en 2 días: días alternos por el resto del bloque.');
    notices.push({
      code: 'dolor_dias_alternos',
      level: 'aviso',
      message: `${muscleLabel(muscle)} pasa a días alternos por el resto del bloque (dolor en 2 días).`,
      muscle,
    });
  }

  const fatigue = detectFatigue({ ...history, date });
  if (fatigue.status === 'terminar_bloque') {
    notices.push({
      code: 'fatiga_terminar_bloque',
      level: 'alerta',
      message: fatigue.message ?? '',
      muscle,
      action: 'adelantar_mantenimiento',
    });
  }
  if (fatigue.status === 'descansar') {
    reasons.push('Cayeron las repeticiones 2 sesiones seguidas.');
    notices.push({ code: 'fatiga_descanso', level: 'aviso', message: fatigue.message ?? '', muscle });
    return item('descanso');
  }

  if (
    schedule === 'alternos' &&
    trainedOn({ muscle, date: addDaysIso(date, -1), sessions: ctx.sessions, exercisesById })
  ) {
    reasons.push(`Días alternos: ayer entrenaste ${muscleLabelLower(muscle)}.`);
    return item('descanso');
  }

  const letter = nextRotationLetter({ ...history, beforeDate: date });
  const picked = pickRotationExercise({
    rotation: ctx.rotation,
    muscle,
    letter,
    avoidExerciseIds: pain?.adjustNextSession?.avoidExerciseIds,
    atHome: atHome ? { exercisesById } : undefined,
  });
  const exercise = picked ? exercisesById.get(picked.exerciseId) : undefined;
  if (atHome && !picked && pickRotationExercise({ rotation: ctx.rotation, muscle, letter })) {
    notices.push({
      code: 'sin_variante_casa',
      level: 'aviso',
      message: `${muscleLabel(muscle)}: ninguna letra de la rotación se puede hacer en casa. Márcala en Programa.`,
      muscle,
    });
    return item('bloqueado');
  }
  if (!picked || !exercise) {
    notices.push({
      code: 'rotacion_incompleta',
      level: 'aviso',
      message: `Falta configurar la rotación A–D de ${muscleLabelLower(muscle)}.`,
      muscle,
    });
    return item('bloqueado');
  }

  if (atHome) reasons.push('Hoy en casa: variante que se hace con mancuernas.');

  let sets = setsPerDayForWeek(week);
  if (pain?.adjustNextSession) {
    sets = halveSets(sets);
    reasons.push('Dolor en la última sesión: otro ejercicio y la mitad de series.');
    notices.push({
      code: 'dolor_ajuste',
      level: 'aviso',
      message: `${muscleLabel(muscle)}: hoy otro ejercicio y la mitad de series por el dolor de la última sesión.`,
      muscle,
    });
  }

  return item('toca', {
    letter: picked.letter,
    exercise,
    sets,
    rirTarget: rirTargetForWeek(week, muscle),
  });
}

function planGym(params: {
  routine: Routine;
  phase: Phase;
  block: Block | null;
  ctx: PlanContext;
  exercisesById: ExercisesById;
  notices: Notice[];
}): GymPlan {
  const { routine, phase, block, ctx, exercisesById, notices } = params;

  const adjustment = gymAdjustment({ phase, block, kind: routine.kind, physioOkCalves: ctx.physioOkCalves });

  if (routine.exercises.length === 0) {
    notices.push({
      code: 'plantilla_vacia',
      level: 'info',
      message: `Elegiste ${routine.name}, pero la plantilla está vacía. Agrega los ejercicios en Programa.`,
      action: 'editar_plantilla',
    });
  }

  const exercises = applyRoutineAdjustment(routine, adjustment, exercisesById).map((pe) => ({
    ...pe,
    rirTarget:
      phase === 'mantenimiento' && block?.muscles.includes(pe.exercise.muscle)
        ? MAINTENANCE_RIR
        : null,
  }));

  return { routine, adjusted: hasAdjustment(adjustment), exercises };
}

/** La plantilla que Juan eligió para ese día; si no eligió, ninguna (no hay plantilla por defecto). */
export function chosenRoutine(date: IsoDate, routines: Routine[], dayRoutines: DayRoutine[]): Routine | null {
  const choice = dayRoutines.find((d) => d.date === date);
  return choice ? (routines.find((r) => r.id === choice.routineId) ?? null) : null;
}

/**
 * La plantilla que sigue en el orden (Upper A → Lower A → Upper B → Lower B →
 * Upper A…) después de la última que eligió antes de ese día. Sin historial,
 * la primera. Es solo una sugerencia: no se elige sola.
 */
export function suggestedRoutine(date: IsoDate, routines: Routine[], dayRoutines: DayRoutine[]): Routine | null {
  if (routines.length === 0) return null;
  let last: DayRoutine | null = null;
  for (const d of dayRoutines) {
    if (d.date < date && (last === null || d.date > last.date) && routines.some((r) => r.id === d.routineId)) {
      last = d;
    }
  }
  if (last === null) return routines[0] ?? null;
  const lastId = last.routineId;
  const index = routines.findIndex((r) => r.id === lastId);
  return routines[(index + 1) % routines.length] ?? null;
}

/** Texto bajo el selector de plantilla de Hoy y Entrenar. */
export function routineChoiceHint(plan: Pick<TodayPlan, 'dayKind' | 'routineChoice'>): string {
  const { chosen, suggested, options } = plan.routineChoice;
  if (chosen) return `Hoy haces ${chosen.name}. Toca otra para cambiarla o la misma para quitarla.`;
  if (options.length === 0) return 'No hay plantillas.';
  const none =
    plan.dayKind === 'solo_especializacion' ? 'Sin plantilla: hoy solo especialización.' : 'Sin plantilla hoy.';
  return suggested ? `${none} En el orden sigue ${suggested.name}.` : none;
}

/** Cuándo va cada músculo de la especialización dentro del día. */
export type Placement = 'inicio' | 'final';

/**
 * "Orden dentro de la sesión": hombro lateral y gemelos al inicio, con
 * energía; bíceps y tríceps al final en los días de upper, para no restarle
 * fuerza a dominadas, remos y presses. En el resto de días, cualquier orden
 * (se dejan al inicio).
 */
export function specializationPlacement(muscle: Muscle, routine: Routine | null): Placement {
  if (routine?.kind === 'upper' && (muscle === 'biceps' || muscle === 'triceps')) return 'final';
  return 'inicio';
}

/** "Solo especialización · 10–15 min" (sábado: después de natación). */
export function soloSpecializationText(weekday: number): string {
  return weekday === 6 ? 'Solo especialización, después de natación' : 'Solo especialización · 10–15 min';
}

export function describeDay(plan: Pick<TodayPlan, 'date' | 'dayKind'>): string | null {
  if (plan.dayKind !== 'solo_especializacion') return null;
  return soloSpecializationText(isoWeekday(plan.date));
}
