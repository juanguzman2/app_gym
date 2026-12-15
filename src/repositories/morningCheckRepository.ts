import type { SqlDb } from '../db/sql';
import type { IsoDate, Joint, MorningStatus } from '../domain/types';

export async function saveMorningCheck(
  db: SqlDb,
  date: IsoDate,
  joint: Joint,
  status: MorningStatus,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO morning_checks (date, joint, status) VALUES (?, ?, ?)
     ON CONFLICT(date, joint) DO UPDATE SET status = excluded.status`,
    [date, joint, status],
  );
}
