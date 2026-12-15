import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { ExerciseForm } from '../../src/components/ExerciseForm';
import { Banner, Body, Card, Muted, Screen } from '../../src/components/ui';
import type { SqlDb } from '../../src/db/sql';
import { formatDisplayDate } from '../../src/domain/dates';
import type { ExerciseInput } from '../../src/domain/forms';
import { formatSetDetail } from '../../src/domain/format';
import { setsForExercise, sortSessions } from '../../src/domain/sessions';
import { useDbData } from '../../src/hooks/useDbData';
import { getExercise, getLoadIncrements, updateExercise } from '../../src/repositories/exerciseRepository';
import { loadSessions } from '../../src/repositories/planRepository';

const HISTORY_SESSIONS = 5;

export default function EjercicioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = Number(id);

  const load = useCallback(
    async (db: SqlDb) => {
      const [exercise, increments, sessions] = await Promise.all([
        getExercise(db, exerciseId),
        getLoadIncrements(db),
        loadSessions(db),
      ]);
      const history = sortSessions(sessions.filter((s) => s.sets.some((x) => x.exerciseId === exerciseId)))
        .reverse()
        .slice(0, HISTORY_SESSIONS)
        .map((s) => ({ id: s.id, date: s.date, sets: setsForExercise(s, exerciseId) }));
      return { exercise, increments, history };
    },
    [exerciseId],
  );
  const { db, data, error } = useDbData(load);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">{error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;
  const { exercise, increments, history } = data;
  if (!exercise) {
    return (
      <Screen>
        <Banner tone="alerta">No encontré este ejercicio.</Banner>
      </Screen>
    );
  }

  const save = async (input: ExerciseInput) => {
    await updateExercise(db, exercise.id, input);
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: exercise.name }} />
      <Card>
        {/* key: si cambia el ejercicio, el formulario arranca de nuevo */}
        <ExerciseForm key={exercise.id} initial={exercise} increments={increments} submitLabel="Guardar" onSubmit={save} />
      </Card>

      <Card title="Últimas veces">
        {history.length === 0 ? <Muted>Todavía no lo has registrado.</Muted> : null}
        {history.map((h) => (
          <Body key={h.id}>
            <Body bold>{formatDisplayDate(h.date)}: </Body>
            {h.sets.map((s) => formatSetDetail(s, exercise)).join(' / ')}
          </Body>
        ))}
      </Card>
    </Screen>
  );
}
