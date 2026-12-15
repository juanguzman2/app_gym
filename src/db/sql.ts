/**
 * Interfaz mínima de base de datos que usan las migraciones y los
 * repositorios. `SQLiteDatabase` de expo-sqlite la cumple; en los tests se
 * usa un adaptador sobre `node:sqlite`.
 */
export type SqlParam = string | number | null;

export interface SqlDb {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlParam[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
