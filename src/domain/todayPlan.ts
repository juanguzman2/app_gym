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
import { applyRoutineAdjustment, NO_ADJUSTMENT, type PlannedExercise } from './routineAdjustments';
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

export interface TodayPlan {
  date: IsoDate;
  phase: Phase;
  block: Block | null;
  week: number | null;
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

  const specialization =
    phase === 'especializacion' && block && week !== null
      ? block.muscles.map((muscle) =>
          planMuscle({ muscle, block, week, date, ctx, exercisesById, notices }),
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

  const gym = planGym({ date, phase, block, ctx, exercisesById, notices });

  return {
    date,
    phase,
    block,
    week,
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
  ctx: PlanContext;
  exercisesById: ExercisesById;
  notices: Notice[];
}): SpecializationItem {
  const { muscle, block, week, date, ctx, exercisesById, notices } = params;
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
  });
  const exercise = picked ? exercisesById.get(picked.exerciseId) : undefined;
  if (!picked || !exercise) {
    notices.push({
      code: 'rotacion_incompleta',
      level: 'aviso',
      message: `Falta configurar la rotación A–D de ${muscleLabelLower(muscle)}.`,
      muscle,
    });
    return item('bloqueado');
  }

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
  date: IsoDate;
  phase: Phase;
  block: Block | null;
  ctx: PlanContext;
  exercisesById: ExercisesById;
  notices: Notice[];
}): GymPlan | null {
  const { date, phase, block, ctx, exercisesById, notices } = params;
  const weekday = isoWeekday(date);
  const routine = ctx.routines.find((r) => r.weekdays.includes(weekday));
  if (!routine) return null;

  let adjustment = NO_ADJUSTMENT;
  if (block && phase === 'especializacion') adjustment = block.routineAdjustments.specialization[routine.kind];
  if (block && phase === 'mantenimiento') adjustment = block.routineAdjustments.maintenance[routine.kind];

  if (routine.exercises.length === 0) {
    notices.push({
      code: 'plantilla_vacia',
      level: 'info',
      message: `Hoy toca ${routine.name}, pero la plantilla está vacía. Agrega los ejercicios en Programa.`,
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

  return { routine, adjusted: adjustment !== NO_ADJUSTMENT, exercises };
}
