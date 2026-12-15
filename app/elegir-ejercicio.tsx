import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';

import { ExerciseForm } from '../src/components/ExerciseForm';
import { Banner, Button, Card, Chip, Field, LinkRow, Muted, Row, Screen } from '../src/components/ui';
import type { SqlDb } from '../src/db/sql';
import type { ExerciseInput } from '../src/domain/forms';
import { formatRepRange } from '../src/domain/format';
import { muscleLabel, MUSCLE_OPTIONS } from '../src/domain/muscles';
import { ROTATION_LETTERS } from '../src/domain/rotation';
import type { Exercise, Muscle, RotationLetter } from '../src/domain/types';
import { errorMessage, useDbData } from '../src/hooks/useDbData';
import { createExercise, getLoadIncrements, listExercises } from '../src/repositories/exerciseRepository';
import { loadRoutines } from '../src/repositories/planRepository';
import { addRoutineExercise, setRotationExercise } from '../src/repositories/routineRepository';

/** Series con las que entra un ejercicio nuevo a la plantilla; se cambian con − / +. */
const DEFAULT_TEMPLATE_SETS = 3;

type Destination = 'plantilla' | 'rotacion' | 'editar';

/**
 * Lista de ejercicios con buscador. Según `destino`:
 * - plantilla: agrega el elegido a la plantilla `routineId`.
 * - rotacion: lo pone en la letra `letter` de `muscle`.
 * - editar: abre el ejercicio para editarlo.
 */
export default function ElegirEjercicioScreen() {
  const params = useLocalSearchParams<{ destino?: string; routineId?: string; muscle?: string; letter?: string }>();
  const destination: Destination =
    params.destino === 'plantilla' || params.destino === 'rotacion' ? params.destino : 'editar';
  const routineId = params.routineId ? Number(params.routineId) : null;
  const letter = ROTATION_LETTERS.includes(params.letter as RotationLetter) ? (params.letter as RotationLetter) : null;
  const targetMuscle: Muscle | null = params.muscle ?? null;

  const load = useCallback(async (db: SqlDb) => {
    const [exercises, increments, routines] = await Promise.all([
      listExercises(db),
      getLoadIncrements(db),
      loadRoutines(db),
    ]);
    return { exercises, increments, routines };
  }, []);
  const { db, data, error, reload } = useDbData(load);

  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<Muscle | null>(targetMuscle);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">{error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;

  const routine = routineId === null ? null : data.routines.find((r) => r.id === routineId);
  const title =
    destination === 'plantilla'
      ? `Agregar a ${routine?.name ?? 'la plantilla'}`
      : destination === 'rotacion' && targetMuscle && letter
        ? `${muscleLabel(targetMuscle)} · ${letter}`
        : 'Ejercicios';

  const pick = async (exercise: Exercise) => {
    if (busy) return;
    if (destination === 'editar') {
      router.push({ pathname: '/ejercicio/[id]', params: { id: String(exercise.id) } });
      return;
    }
    setBusy(true);
    try {
      if (destination === 'plantilla' && routineId !== null) {
        await addRoutineExercise(db, routineId, exercise.id, DEFAULT_TEMPLATE_SETS);
      } else if (destination === 'rotacion' && targetMuscle && letter) {
        await setRotationExercise(db, targetMuscle, letter, exercise.id);
      }
      router.back();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirmPick = (exercise: Exercise) => {
    if (destination === 'rotacion' && targetMuscle && exercise.muscle !== targetMuscle) {
      Alert.alert(
        'Otro músculo',
        `«${exercise.name}» está marcado como ${muscleLabel(exercise.muscle)}, no ${muscleLabel(targetMuscle)}. La rotación cuenta las sesiones por músculo, así que conviene que coincidan.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Usarlo igual', onPress: () => void pick(exercise) },
        ],
      );
      return;
    }
    void pick(exercise);
  };

  const create = async (input: ExerciseInput) => {
    const id = await createExercise(db, input);
    setCreating(false);
    if (destination === 'editar') {
      await reload();
      return;
    }
    await pick({ ...input, id });
  };

  const q = query.trim().toLowerCase();
  const visible = data.exercises.filter(
    (e) => (!muscleFilter || e.muscle === muscleFilter) && (!q || e.name.toLowerCase().includes(q)),
  );

  return (
    <Screen>
      <Stack.Screen options={{ title }} />

      {creating ? (
        <Card title="Ejercicio nuevo">
          <ExerciseForm
            defaultMuscle={muscleFilter ?? targetMuscle}
            increments={data.increments}
            submitLabel={destination === 'editar' ? 'Crear' : 'Crear y usar'}
            onSubmit={create}
            onCancel={() => setCreating(false)}
          />
        </Card>
      ) : (
        <Button label="Crear ejercicio nuevo" variant="primary" onPress={() => setCreating(true)} />
      )}

      <Field value={query} onChangeText={setQuery} placeholder="Buscar por nombre" />
      <Row wrap>
        <Chip label="Todos" selected={muscleFilter === null} onPress={() => setMuscleFilter(null)} />
        {MUSCLE_OPTIONS.map((m) => (
          <Chip key={m.value} label={m.label} selected={muscleFilter === m.value} onPress={() => setMuscleFilter(m.value)} />
        ))}
      </Row>

      <Card>
        {visible.length === 0 ? (
          <Muted>No hay ejercicios con ese filtro. Créalo con el botón de arriba.</Muted>
        ) : (
          visible.map((e) => (
            <View key={e.id}>
              <LinkRow
                title={e.name}
                subtitle={`${muscleLabel(e.muscle)} · ${formatRepRange(e)}`}
                onPress={() => confirmPick(e)}
              />
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}
