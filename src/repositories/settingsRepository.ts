import { SETTING_KEYS } from '../db/seedData';
import type { SqlDb } from '../db/sql';

export async function getSetting(db: SqlDb, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: SqlDb, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function getPhysioOkCalves(db: SqlDb): Promise<boolean> {
  return (await getSetting(db, SETTING_KEYS.physioOkCalves)) === 'true';
}

export async function setPhysioOkCalves(db: SqlDb, ok: boolean): Promise<void> {
  await setSetting(db, SETTING_KEYS.physioOkCalves, ok ? 'true' : 'false');
}

/** Día en que se marcó "Hoy entreno en casa" (null si nunca). */
export async function getAtHomeDate(db: SqlDb): Promise<string | null> {
  const value = await getSetting(db, SETTING_KEYS.atHomeDate);
  return value || null;
}

/** Marca o desmarca "Hoy entreno en casa" para esa fecha. */
export async function setAtHome(db: SqlDb, date: string, atHome: boolean): Promise<void> {
  await setSetting(db, SETTING_KEYS.atHomeDate, atHome ? date : '');
}
