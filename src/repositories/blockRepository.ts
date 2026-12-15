import type { SqlDb } from '../db/sql';
import { advanceMaintenance } from '../domain/blocks';
import type { Block, IsoDate } from '../domain/types';
import { toBlock, type BlockRow } from './mappers';

export async function listBlocks(db: SqlDb): Promise<Block[]> {
  const rows = await db.getAllAsync<BlockRow>('SELECT * FROM blocks ORDER BY number', []);
  return rows.map(toBlock);
}

/** Regla 5: Juan decide terminar la especialización antes y pasar a mantenimiento desde `date`. */
export async function advanceBlockMaintenance(db: SqlDb, blockId: number, date: IsoDate): Promise<Block> {
  const row = await db.getFirstAsync<BlockRow>('SELECT * FROM blocks WHERE id = ?', [blockId]);
  if (!row) throw new Error('No encontré el bloque');
  const updated = advanceMaintenance(toBlock(row), date);
  await db.runAsync('UPDATE blocks SET end_date = ?, maint_start_date = ? WHERE id = ?', [
    updated.endDate,
    updated.maintStartDate,
    blockId,
  ]);
  return updated;
}
