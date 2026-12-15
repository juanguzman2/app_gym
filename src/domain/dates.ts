import { addDays, differenceInCalendarDays, format, getISODay, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

import type { IsoDate } from './types';

/** Bogotá está en UTC−5 todo el año (sin horario de verano). */
const BOGOTA_UTC_OFFSET_HOURS = -5;

export function parseIsoDate(date: IsoDate): Date {
  return parseISO(date);
}

export function toIsoDate(date: Date): IsoDate {
  return format(date, 'yyyy-MM-dd');
}

/** Días de calendario de `from` a `to` (positivo si `to` es posterior). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return differenceInCalendarDays(parseIsoDate(to), parseIsoDate(from));
}

export function addDaysIso(date: IsoDate, days: number): IsoDate {
  return toIsoDate(addDays(parseIsoDate(date), days));
}

/** 1 = lunes … 7 = domingo. */
export function isoWeekday(date: IsoDate): number {
  return getISODay(parseIsoDate(date));
}

/** "3 ene 2027" */
export function formatDisplayDate(date: IsoDate): string {
  return format(parseIsoDate(date), 'd MMM yyyy', { locale: es });
}

/** Fecha de hoy en America/Bogota, sin depender de la zona del sistema. */
export function todayInBogota(now: Date = new Date()): IsoDate {
  const bogota = new Date(now.getTime() + BOGOTA_UTC_OFFSET_HOURS * 60 * 60 * 1000);
  const y = bogota.getUTCFullYear();
  const m = String(bogota.getUTCMonth() + 1).padStart(2, '0');
  const d = String(bogota.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isWithin(date: IsoDate, start: IsoDate, end: IsoDate): boolean {
  return date >= start && date <= end;
}

/** "dd/mm/aaaa" → "aaaa-mm-dd" (o null si no es una fecha válida). */
export function parseDmy(text: string): IsoDate | null {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${(m[2] ?? '').padStart(2, '0')}-${(m[1] ?? '').padStart(2, '0')}`;
  const parsed = parseIsoDate(iso);
  return Number.isNaN(parsed.getTime()) || toIsoDate(parsed) !== iso ? null : iso;
}

/** "aaaa-mm-dd" → "dd/mm/aaaa" */
export function formatDmy(date: IsoDate): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

const WEEKDAY_SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
export const WEEKDAY_INITIALS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** 1 → "lun" … 7 → "dom" */
export function weekdayShort(day: number): string {
  return WEEKDAY_SHORT[day - 1] ?? String(day);
}

/** [1, 4] → "lun y jue" */
export function describeWeekdays(weekdays: number[]): string {
  const names = [...weekdays].sort((a, b) => a - b).map((d) => WEEKDAY_SHORT[d - 1] ?? String(d));
  if (names.length === 0) return 'ningún día';
  if (names.length === 1) return names[0] as string;
  return `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
}
