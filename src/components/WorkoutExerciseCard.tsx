import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { formatDisplayDate } from '../domain/dates';
import { validateSetForm } from '../domain/forms';
import { formatKg, formatRepRange, formatSetDetail } from '../domain/format';
import { muscleLabel } from '../domain/muscles';
import { describeRirTarget } from '../domain/program';
import { evaluateSoreness } from '../domain/soreness';
import type { IsoDate } from '../domain/types';
import {
  defaultWeightForNextSet,
  describeSuggestion,
  painWarning,
  type WorkoutExercise,
  type WorkoutSection,
} from '../domain/workout';
import { errorMessage } from '../hooks/useDbData';
import { deleteSet, saveSet, setSoreness, type LoggedSet } from '../repositories/sessionRepository';
import { useRestTimer } from '../store/restTimer';
import { colors } from './theme';
import { Banner, Body, Button, Card, Chip, Field, IconButton, Muted, Row } from './ui';

export function WorkoutExerciseCard({
  item,
  section,
  date,
  todaySets,
  severeSoreness,
  onChanged,
}: {
  item: WorkoutExercise;
  section: WorkoutSection;
  date: IsoDate;
  /** Series de hoy de este ejercicio en esta sesión. */
  todaySets: LoggedSet[];
  severeSoreness: boolean;
  onChanged: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const startRest = useRestTimer((s) => s.start);
  const { exercise } = item;

  const [weight, setWeight] = useState(() => {
    const kg = defaultWeightForNextSet(item.suggestion, todaySets);
    return kg === null ? '' : formatKg(kg);
  });
  const [reps, setReps] = useState('');
  const [rir, setRir] = useState('');
  const [pain, setPain] = useState('');
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState(false);

  const done = todaySets.length;
  const complete = done >= item.targetSets;
  const soreness = severeSoreness
    ? evaluateSoreness({
        muscle: item.muscle,
        severeSoreness,
        previousFirstSet: item.previous?.sets[0] ?? null,
        todayFirstSet: todaySets[0] ?? null,
      })
    : null;

  const save = async () => {
    const result = validateSetForm({ weight, reps, rir, pain }, exercise);
    if (!result.ok) {
      Alert.alert('Revisa la serie', result.error);
      return;
    }
    setSaving(true);
    try {
      await saveSet(db, {
        date,
        type: section.sessionType,
        blockId: section.blockId,
        exerciseId: exercise.id,
        atHome: section.atHome,
        set: result.value,
      });
      setReps('');
      setRir('');
      setPain('');
      setExtra(false);
      startRest({ exerciseName: exercise.name, nextSet: done + 2, targetSets: item.targetSets });
      await onChanged();
      const warning = painWarning({
        muscle: item.muscle,
        pain: result.value.pain,
        specialization: section.sessionType === 'especializacion',
      });
      if (warning) Alert.alert('Dolor', warning);
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (set: LoggedSet) => {
    Alert.alert('Borrar serie', `¿Borrar la serie ${set.setNumber} (${formatSetDetail(set, exercise)})?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () =>
          void deleteSet(db, set.id)
            .then(onChanged)
            .catch((e: unknown) => Alert.alert('No se pudo borrar', errorMessage(e))),
      },
    ]);
  };

  const toggleSoreness = async () => {
    try {
      await setSoreness(db, date, item.muscle, !severeSoreness);
      await onChanged();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    }
  };

  return (
    <Card
      title={`${item.letter ? `${item.letter} · ` : ''}${exercise.name}`}
      right={<Body bold>{`${done}/${item.targetSets}`}</Body>}
    >
      <Muted>
        {muscleLabel(item.muscle)} · {item.targetSets} {item.targetSets === 1 ? 'serie' : 'series'} ·{' '}
        {formatRepRange(exercise)}
        {item.rirTarget ? ` · ${describeRirTarget(item.rirTarget)}` : ''}
      </Muted>
      {item.note ? <Muted>Nota: {item.note}</Muted> : null}
      {exercise.techniqueNote ? <Muted>Técnica: {exercise.techniqueNote}</Muted> : null}
      {item.reasons.map((r) => (
        <Banner key={r} tone="aviso">
          {r}
        </Banner>
      ))}
      <Banner tone="info">{describeSuggestion(item.suggestion)}</Banner>
      {item.previous ? (
        <Muted>
          La vez anterior ({formatDisplayDate(item.previous.date)}):{' '}
          {item.previous.sets.map((s) => formatSetDetail(s, exercise)).join(' / ')}
        </Muted>
      ) : null}

      {item.allowsSoreness ? (
        <Row wrap>
          <Chip label="Agujetas fuertes" selected={severeSoreness} onPress={() => void toggleSoreness()} />
          {severeSoreness && !soreness?.lightDay ? (
            <Muted>Si en la serie 1 no llegas a lo de la vez anterior, te aviso.</Muted>
          ) : null}
        </Row>
      ) : null}
      {soreness?.message ? <Banner tone="aviso">{soreness.message}</Banner> : null}

      {todaySets.map((s) => (
        <Row key={s.id}>
          <Body>
            <Body bold>Serie {s.setNumber}: </Body>
            {formatSetDetail(s, exercise)}
          </Body>
          <View style={{ flex: 1 }} />
          <IconButton
            icon="trash-outline"
            label={`Borrar serie ${s.setNumber}`}
            color={colors.dangerText}
            onPress={() => confirmDelete(s)}
          />
        </Row>
      ))}

      {complete && !extra ? (
        <Row wrap>
          <Banner tone="ok">Series completas.</Banner>
          <Button label="Agregar otra serie" onPress={() => setExtra(true)} />
        </Row>
      ) : (
        <>
          <Row style={{ alignItems: 'flex-start' }}>
            {!exercise.isBodyweight ? (
              <Field label="Peso (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" style={{ flex: 1.3 }} />
            ) : null}
            <Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" style={{ flex: 1 }} />
            <Field label="RIR" value={rir} onChangeText={setRir} keyboardType="number-pad" placeholder="—" style={{ flex: 1 }} />
            <Field label="Dolor" value={pain} onChangeText={setPain} keyboardType="number-pad" placeholder="0–10" style={{ flex: 1 }} />
          </Row>
          <Button
            label={saving ? 'Guardando…' : `Guardar serie ${done + 1}`}
            variant="primary"
            disabled={saving}
            onPress={() => void save()}
          />
        </>
      )}
    </Card>
  );
}
