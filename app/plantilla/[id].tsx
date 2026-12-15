import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Alert, View } from 'react-native';

import { colors } from '../../src/components/theme';
import {
  Banner,
  Body,
  Button,
  Card,
  Chip,
  Divider,
  IconButton,
  Muted,
  Row,
  Screen,
  Stepper,
} from '../../src/components/ui';
import type { SqlDb } from '../../src/db/sql';
import { describeWeekdays, WEEKDAY_INITIALS } from '../../src/domain/dates';
import { formatRepRange } from '../../src/domain/format';
import { muscleLabel } from '../../src/domain/muscles';
import { applyRoutineAdjustment, NO_ADJUSTMENT, setsByMuscle } from '../../src/domain/routineAdjustments';
import { indexExercises } from '../../src/domain/sessions';
import { errorMessage, useDbData } from '../../src/hooks/useDbData';
import { listExercises } from '../../src/repositories/exerciseRepository';
import { loadRoutines } from '../../src/repositories/planRepository';
import {
  moveRoutineExercise,
  removeRoutineExercise,
  setRoutineExerciseSets,
  setRoutineWeekdays,
} from '../../src/repositories/routineRepository';

/** Lo que dice el CLAUDE.md del upper actual, como guía al armar la plantilla. */
const TEMPLATE_HINTS: Record<string, string> = {
  upper:
    'Tu upper actual: pecho 2 ejercicios (7 series), espalda 2 (7), hombro 2 (7: press + elevación lateral), bíceps 1 (3) y tríceps 1 (1).',
  lower: 'Estructura similar al upper.',
};

export default function PlantillaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);

  const load = useCallback(
    async (db: SqlDb) => {
      const [routines, exercises] = await Promise.all([loadRoutines(db), listExercises(db)]);
      return { routine: routines.find((r) => r.id === routineId) ?? null, exercises };
    },
    [routineId],
  );
  const { db, data, error, reload } = useDbData(load);

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
      await reload();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    }
  };

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">{error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;
  const { routine, exercises } = data;
  if (!routine) {
    return (
      <Screen>
        <Banner tone="alerta">No encontré esta plantilla.</Banner>
      </Screen>
    );
  }

  const byId = indexExercises(exercises);
  const planned = applyRoutineAdjustment(routine, NO_ADJUSTMENT, byId);
  const totals = setsByMuscle(planned);

  const toggleDay = (day: number) => {
    const next = routine.weekdays.includes(day)
      ? routine.weekdays.filter((d) => d !== day)
      : [...routine.weekdays, day];
    void run(() => setRoutineWeekdays(db, routine.id, next));
  };

  const confirmRemove = (itemId: number, name: string) => {
    Alert.alert('Quitar ejercicio', `¿Quitar «${name}» de ${routine.name}? El ejercicio y su historial se conservan.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Quitar', style: 'destructive', onPress: () => void run(() => removeRoutineExercise(db, itemId)) },
    ]);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: routine.name }} />

      <Card title="Días">
        <Row wrap>
          {WEEKDAY_INITIALS.map((initial, i) => (
            <Chip key={initial} label={initial} selected={routine.weekdays.includes(i + 1)} onPress={() => toggleDay(i + 1)} />
          ))}
        </Row>
        <Muted>{describeWeekdays(routine.weekdays)}</Muted>
      </Card>

      <Card title="Ejercicios">
        {TEMPLATE_HINTS[routine.kind] ? <Muted>{TEMPLATE_HINTS[routine.kind]}</Muted> : null}
        {routine.exercises.length === 0 ? <Banner tone="info">Todavía no tiene ejercicios.</Banner> : null}
        {routine.exercises.map((item, index) => {
          const exercise = byId.get(item.exerciseId);
          const name = exercise?.name ?? 'Ejercicio borrado';
          return (
            <View key={item.id} style={{ gap: 6 }}>
              {index > 0 ? <Divider /> : null}
              <Row>
                <View style={{ flex: 1 }}>
                  <Body bold>
                    {index + 1}. {name}
                  </Body>
                  <Muted>
                    {exercise ? `${muscleLabel(exercise.muscle)} · ${formatRepRange(exercise)}` : ''}
                  </Muted>
                </View>
                <IconButton
                  icon="create-outline"
                  label={`Editar ${name}`}
                  onPress={() => router.push({ pathname: '/ejercicio/[id]', params: { id: String(item.exerciseId) } })}
                />
              </Row>
              <Row>
                <Stepper
                  value={item.targetSets}
                  onChange={(sets) => void run(() => setRoutineExerciseSets(db, item.id, sets))}
                  suffix={item.targetSets === 1 ? 'serie' : 'series'}
                />
                <View style={{ flex: 1 }} />
                <IconButton
                  icon="arrow-up"
                  label="Subir"
                  disabled={index === 0}
                  onPress={() => void run(() => moveRoutineExercise(db, item.id, -1))}
                />
                <IconButton
                  icon="arrow-down"
                  label="Bajar"
                  disabled={index === routine.exercises.length - 1}
                  onPress={() => void run(() => moveRoutineExercise(db, item.id, 1))}
                />
                <IconButton
                  icon="trash-outline"
                  label={`Quitar ${name}`}
                  color={colors.dangerText}
                  onPress={() => confirmRemove(item.id, name)}
                />
              </Row>
            </View>
          );
        })}
        <Button
          label="Agregar ejercicio"
          variant="primary"
          onPress={() =>
            router.push({ pathname: '/elegir-ejercicio', params: { destino: 'plantilla', routineId: String(routine.id) } })
          }
        />
      </Card>

      {totals.length > 0 ? (
        <Card title="Series por músculo">
          {totals.map((t) => (
            <Row key={t.muscle}>
              <Body>{muscleLabel(t.muscle)}</Body>
              <View style={{ flex: 1 }} />
              <Body bold>{t.sets}</Body>
            </Row>
          ))}
          <Muted>Sin los ajustes del bloque. En cada bloque la app quita o resta series sola.</Muted>
        </Card>
      ) : null}
    </Screen>
  );
}
