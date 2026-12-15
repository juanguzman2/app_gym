import type { Exercise, SessionSet } from './types';

/** 12.5 → "12,5"; 10 → "10" (coma decimal, es-CO). */
export function formatKg(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace('.', ',');
}

/** Redondea al múltiplo más cercano del incremento (evita 7.499999). */
export function roundToIncrement(value: number, increment: number): number {
  if (increment <= 0) return value;
  return fix(Math.round(value / increment) * increment);
}

/** Múltiplo del incremento más alto que no pasa de `value`. */
export function floorToIncrement(value: number, increment: number): number {
  if (increment <= 0) return value;
  return fix(Math.floor(fix(value / increment)) * increment);
}

function fix(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Lee un número escrito en el celular: acepta coma o punto decimal ("12,5").
 * Devuelve null si está vacío o no es un número.
 */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (clean === '' || !/^-?\d*\.?\d+$/.test(clean)) return null;
  return Number(clean);
}

/** "10 kg × 12" o "12 reps" (peso corporal). */
export function formatSet(set: Pick<SessionSet, 'weightKg' | 'reps'>, exercise?: Pick<Exercise, 'isBodyweight'>): string {
  if (set.weightKg === null || exercise?.isBodyweight) return `${set.reps} reps`;
  return `${formatKg(set.weightKg)} kg × ${set.reps}`;
}

/** "10 kg × 12 · RIR 2 · dolor 3" */
export function formatSetDetail(set: SessionSet, exercise?: Pick<Exercise, 'isBodyweight'>): string {
  const parts = [formatSet(set, exercise)];
  if (set.rir !== null) parts.push(`RIR ${set.rir}`);
  if (set.pain !== null && set.pain > 0) parts.push(`dolor ${set.pain}`);
  return parts.join(' · ');
}

/** "12–15 reps" o "al fallo técnico". */
export function formatRepRange(exercise: Pick<Exercise, 'repMin' | 'repMax'>): string {
  if (exercise.repMin === null || exercise.repMax === null) return 'al fallo técnico';
  if (exercise.repMin === exercise.repMax) return `${exercise.repMin} reps`;
  return `${exercise.repMin}–${exercise.repMax} reps`;
}
