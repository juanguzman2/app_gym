/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { SqlDb, SqlParam } from '../sql';

/** Base SQLite en memoria (node:sqlite) con la misma interfaz que expo-sqlite. */
export function createTestDb(): SqlDb & { close(): void } {
  const db = new DatabaseSync(':memory:');
  const bind = (params: SqlParam[]) => params as SQLInputValue[];
  return {
    async execAsync(source) {
      db.exec(source);
    },
    async runAsync(source, params) {
      const result = db.prepare(source).run(...bind(params));
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
    async getFirstAsync<T>(source: string, params: SqlParam[]) {
      return (db.prepare(source).get(...bind(params)) ?? null) as T | null;
    },
    async getAllAsync<T>(source: string, params: SqlParam[]) {
      return db.prepare(source).all(...bind(params)) as T[];
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}
