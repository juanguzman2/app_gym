import { addDaysIso, daysBetween, isWithin } from './dates';
import type { Block, IsoDate } from './types';

export type Phase = 'especializacion' | 'mantenimiento' | 'fuera';

export interface BlockPosition {
  phase: Phase;
  block: Block | null;
  /** Semana del bloque (1–5) solo durante la especialización. */
  week: number | null;
}

export function findBlockPosition(date: IsoDate, blocks: Block[]): BlockPosition {
  for (const block of blocks) {
    if (isWithin(date, block.startDate, block.endDate)) {
      return { phase: 'especializacion', block, week: weekOfBlock(block, date) };
    }
    if (isWithin(date, block.maintStartDate, block.maintEndDate)) {
      return { phase: 'mantenimiento', block, week: null };
    }
  }
  return { phase: 'fuera', block: null, week: null };
}

/** Semana del bloque = floor(días desde start_date / 7) + 1. */
export function weekOfBlock(block: Block, date: IsoDate): number {
  return Math.floor(daysBetween(block.startDate, date) / 7) + 1;
}

export function sortBlocks(blocks: Block[]): Block[] {
  return [...blocks].sort((a, b) => a.number - b.number);
}

export function programStartDate(blocks: Block[]): IsoDate | null {
  return sortBlocks(blocks)[0]?.startDate ?? null;
}

export function programEndDate(blocks: Block[]): IsoDate | null {
  return sortBlocks(blocks).at(-1)?.maintEndDate ?? null;
}

export function isProgramFinished(date: IsoDate, blocks: Block[]): boolean {
  const end = programEndDate(blocks);
  return end !== null && date > end;
}

/**
 * Adelanta el mantenimiento a partir de `date` (regla de fatiga). Solo cambia
 * este bloque: la especialización termina el día anterior y el mantenimiento
 * empieza ese día. El fin del mantenimiento y los bloques siguientes no se
 * mueven solos; eso lo decide Juan.
 */
export function advanceMaintenance(block: Block, date: IsoDate): Block {
  if (!(date > block.startDate && date <= block.endDate)) {
    throw new Error(
      `Solo se puede adelantar el mantenimiento durante la especialización del bloque ${block.number}`,
    );
  }
  return { ...block, endDate: addDaysIso(date, -1), maintStartDate: date };
}
