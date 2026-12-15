import type { Muscle } from './types';

/** Semanas de especialización de cada bloque (luego viene 1 de mantenimiento). */
export const SPECIALIZATION_WEEKS = 5;

/** Dolor máximo aceptable durante una serie (0–10). */
export const PAIN_THRESHOLD = 3;

/**
 * Objetivo de cercanía al fallo.
 * - `reserve`: todas las series con min–max repeticiones en reserva.
 * - `last_set_failure`: la última serie al fallo.
 * - `most_failure`: la mayoría de las series al fallo.
 */
export type RirTarget =
  | { kind: 'reserve'; min: number; max: number; noFailure: boolean }
  | { kind: 'last_set_failure' }
  | { kind: 'most_failure' };

/** Series por día de cada músculo según la semana del bloque. */
export function setsPerDayForWeek(week: number): number {
  if (week <= 1) return 2;
  if (week === 2) return 3;
  return 4;
}

export function rirTargetForWeek(week: number, muscle: Muscle): RirTarget {
  if (week <= 1) return { kind: 'reserve', min: 2, max: 3, noFailure: true };
  if (week === 2) return { kind: 'last_set_failure' };
  if (muscle === 'gemelos') return { kind: 'reserve', min: 1, max: 1, noFailure: true };
  return { kind: 'most_failure' };
}

export const MAINTENANCE_RIR: RirTarget = { kind: 'reserve', min: 1, max: 2, noFailure: true };

export function describeRirTarget(target: RirTarget): string {
  switch (target.kind) {
    case 'reserve': {
      const range = target.min === target.max ? `${target.min}` : `${target.min}–${target.max}`;
      return target.min >= 2 ? `${range} en reserva, nada al fallo` : `${range} en reserva`;
    }
    case 'last_set_failure':
      return 'Última serie al fallo';
    case 'most_failure':
      return 'La mayoría al fallo';
  }
}

/** "La mitad de series" tras dolor: hacia abajo, mínimo 1. */
export function halveSets(sets: number): number {
  return Math.max(1, Math.floor(sets / 2));
}
