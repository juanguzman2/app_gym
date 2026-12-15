import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import type { SqlDb } from '../db/sql';

/**
 * Carga datos de SQLite cada vez que la pantalla gana el foco. `load` debe ser
 * estable (función de módulo o `useCallback`).
 */
export function useDbData<T>(load: (db: SqlDb) => Promise<T>) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await load(db));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [db, load]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { db, data, error, reload };
}

/** Ejecuta una escritura y muestra el error en vez de fallar en silencio. */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
