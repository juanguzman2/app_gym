import { MIGRATIONS } from './migrations';
import type { SqlDb } from './sql';

export const DATABASE_NAME = 'gym.db';

/**
 * Aplica las migraciones pendientes según `PRAGMA user_version`. Cada
 * migración corre en su propia transacción junto con el cambio de versión.
 */
export async function migrateDbIfNeeded(db: SqlDb): Promise<number> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version <= version) continue;
    await db.withTransactionAsync(async () => {
      await migration.up(db);
      await db.execAsync(`PRAGMA user_version = ${Math.trunc(migration.version)}`);
    });
    version = migration.version;
  }
  return version;
}

/** Versión del esquema de la base (la de la última migración aplicada). */
export async function getSchemaVersion(db: SqlDb): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  return row?.user_version ?? 0;
}
