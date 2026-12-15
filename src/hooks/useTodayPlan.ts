import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { todayInBogota } from '../domain/dates';
import { getTodayPlan, type TodayPlan } from '../domain/todayPlan';
import { loadPlanContext } from '../repositories/planRepository';

interface State {
  plan: TodayPlan | null;
  error: string | null;
}

/** Carga el plan de hoy cada vez que la pantalla gana el foco. */
export function useTodayPlan() {
  const db = useSQLiteContext();
  const [state, setState] = useState<State>({ plan: null, error: null });

  const reload = useCallback(async () => {
    try {
      const ctx = await loadPlanContext(db);
      setState({ plan: getTodayPlan(todayInBogota(), ctx), error: null });
    } catch (e) {
      setState({ plan: null, error: e instanceof Error ? e.message : String(e) });
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { ...state, reload };
}
