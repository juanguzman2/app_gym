import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { colors } from '../../src/components/theme';
import {
  Banner,
  Body,
  Button,
  Card,
  Chip,
  Divider,
  Field,
  IconButton,
  Muted,
  Row,
  Screen,
  Stepper,
} from '../../src/components/ui';
import { describeWeekdays, WEEKDAY_INITIALS } from '../../src/domain/dates';
import { formatRepRange } from '../../src/domain/format';
import {
  routineEntryToForm,
  validateRoutineEntryForm,
  type RoutineEntryForm,
} from '../../src/domain/forms';
import { muscleLabel } from '../../src/domain/muscles';
import {
  applyRoutineAdjustment,
  joinWithY,
  NO_ADJUSTMENT,
  routinePhaseTable,
  setsByMuscle,
  type PhaseTable,
} from '../../src/domain/routineAdjustments';
import { indexExercises } from '../../src/domain/sessions';
import type { Exercise, RoutineExercise } from '../../src/domain/types';
import { errorMessage, useDbData } from '../../src/hooks/useDbData';
import { loadPlanContext } from '../../src/repositories/planRepository';
import {
  moveRoutineExercise,
  removeRoutineExercise,
  setRoutineExerciseDetails,
  setRoutineExerciseSets,
  setRoutineWeekdays,
} from '../../src/repositories/routineRepository';

export default function PlantillaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);
  const { db, data: ctx, error, reload } = useDbData(loadPlanContext);
  const [editingId, setEditingId] = useState<number | null>(null);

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
  if (!ctx) return <Screen>{null}</Screen>;
  const routine = ctx.routines.find((r) => r.id === routineId) ?? null;
  if (!routine) {
    return (
      <Screen>
        <Banner tone="alerta">No encontré esta plantilla.</Banner>
      </Screen>
    );
  }

  const byId = indexExercises(ctx.exercises);
  const planned = applyRoutineAdjustment(routine, NO_ADJUSTMENT, byId);
  const plannedById = new Map(planned.map((p) => [p.entryId, p]));
  const totals = setsByMuscle(planned);
  const phases = routinePhaseTable({ routine, blocks: ctx.blocks, exercisesById: byId, physioOkCalves: ctx.physioOkCalves });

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
        {routine.exercises.length === 0 ? <Banner tone="info">Todavía no tiene ejercicios.</Banner> : null}
        {routine.exercises.map((item, index) => {
          const exercise = byId.get(item.exerciseId);
          const inRoutine = plannedById.get(item.id)?.exercise ?? exercise;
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
                    {inRoutine
                      ? `${muscleLabel(inRoutine.muscle)} · ${formatRepRange(inRoutine)}${inRoutine.isCompound ? ' · compuesto' : ''}`
                      : ''}
                  </Muted>
                  {item.note ? <Muted>{item.note}</Muted> : null}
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
                  icon="options-outline"
                  label={`Reps y nota de ${name}`}
                  disabled={!exercise}
                  onPress={() => setEditingId(editingId === item.id ? null : item.id)}
                />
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
              {editingId === item.id && exercise ? (
                <EntryDetailsForm
                  entry={item}
                  exercise={exercise}
                  routineName={routine.name}
                  onCancel={() => setEditingId(null)}
                  onSave={(form) => {
                    const result = validateRoutineEntryForm(form, exercise);
                    if (!result.ok) {
                      Alert.alert('Revisa las reps', result.error);
                      return;
                    }
                    setEditingId(null);
                    void run(() => setRoutineExerciseDetails(db, item.id, result.value));
                  }}
                />
              ) : null}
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

      {phases.rows.length > 0 && phases.columns.length > 1 ? (
        <PhaseTableCard table={phases} physioOkCalves={ctx.physioOkCalves} />
      ) : null}

      {totals.length > 0 ? (
        <Card title="Series por músculo">
          {totals.map((t) => (
            <Row key={t.muscle}>
              <Body>{muscleLabel(t.muscle)}</Body>
              <View style={{ flex: 1 }} />
              <Body bold>{t.sets}</Body>
            </Row>
          ))}
          <Muted>Sin los ajustes del bloque (columna M).</Muted>
        </Card>
      ) : null}
    </Screen>
  );
}

function EntryDetailsForm({
  entry,
  exercise,
  routineName,
  onSave,
  onCancel,
}: {
  entry: RoutineExercise;
  exercise: Exercise;
  routineName: string;
  onSave: (form: RoutineEntryForm) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(() => routineEntryToForm(entry, exercise));
  return (
    <View style={{ gap: 8, paddingVertical: 4 }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Field
          label="Reps mín."
          value={form.repMin}
          onChangeText={(repMin) => setForm((f) => ({ ...f, repMin }))}
          keyboardType="number-pad"
          style={{ flex: 1 }}
        />
        <Field
          label="Reps máx."
          value={form.repMax}
          onChangeText={(repMax) => setForm((f) => ({ ...f, repMax }))}
          keyboardType="number-pad"
          style={{ flex: 1 }}
        />
      </Row>
      <Muted>
        Solo para {routineName}. El ejercicio tiene {formatRepRange(exercise)}; deja las reps vacías para usar esas.
      </Muted>
      <Field
        label="Nota"
        value={form.note}
        onChangeText={(note) => setForm((f) => ({ ...f, note }))}
        placeholder="Ej. Compuesto, descanso 2–3 min"
      />
      <Row>
        <Button label="Guardar" variant="primary" onPress={() => onSave(form)} />
        <Button label="Cancelar" onPress={onCancel} />
      </Row>
    </View>
  );
}

const SETS_COLUMN_WIDTH = 34;

function PhaseTableCard({ table, physioOkCalves }: { table: PhaseTable; physioOkCalves: boolean }) {
  const specialization = table.columns.slice(1);
  return (
    <Card title="Series por fase">
      <Row>
        <View style={{ flex: 1 }} />
        {table.columns.map((c) => (
          <Body key={c.key} bold style={{ width: SETS_COLUMN_WIDTH, textAlign: 'center' }}>
            {c.key}
          </Body>
        ))}
      </Row>
      {table.rows.map((row) => (
        <Row key={row.entryId}>
          <Body style={{ flex: 1 }}>{row.exercise.name}</Body>
          {row.sets.map((sets, i) => (
            <Body
              key={table.columns[i]?.key ?? i}
              style={{ width: SETS_COLUMN_WIDTH, textAlign: 'center', color: sets === null ? colors.faint : colors.text }}
            >
              {sets === null ? '—' : String(sets)}
            </Body>
          ))}
        </Row>
      ))}
      <Muted>M: mantenimiento y fuera del programa (la plantilla tal cual).</Muted>
      {specialization.map((c) => (
        <Muted key={c.key}>
          {c.key}: especialización de {joinWithY(c.muscles.map((m) => muscleLabel(m).toLowerCase()))} (bloques{' '}
          {joinWithY(c.blockNumbers.map(String))}).
        </Muted>
      ))}
      <Muted>— = se quita ese día (lo reemplaza la especialización). Los compuestos restan 1 serie.</Muted>
      {!physioOkCalves ? (
        <Muted>Sin el visto bueno del fisio, los gemelos se quedan como en M.</Muted>
      ) : null}
    </Card>
  );
}
