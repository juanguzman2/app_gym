import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { DayRoutinePicker } from '../../src/components/DayRoutinePicker';
import { RestTimerBar } from '../../src/components/RestTimerBar';
import { colors } from '../../src/components/theme';
import { Banner, Body, Button, Card, IconButton, Muted, Row, Screen } from '../../src/components/ui';
import { WorkoutExerciseCard } from '../../src/components/WorkoutExerciseCard';
import type { SqlDb } from '../../src/db/sql';
import { formatDisplayDate, todayInBogota } from '../../src/domain/dates';
import { formatSetDetail } from '../../src/domain/format';
import { muscleLabel } from '../../src/domain/muscles';
import { indexExercises } from '../../src/domain/sessions';
import { getTodayPlan } from '../../src/domain/todayPlan';
import { buildWorkout } from '../../src/domain/workout';
import { errorMessage, useDbData } from '../../src/hooks/useDbData';
import { loadPlanContext } from '../../src/repositories/planRepository';
import { deleteSet, loadSetsForDate, loadSorenessForDate, type LoggedSet } from '../../src/repositories/sessionRepository';

const SKIPPED_LABELS = { descanso: 'descanso hoy', retirado: 'fuera del bloque', bloqueado: 'pendiente' } as const;

async function loadWorkout(db: SqlDb) {
  const date = todayInBogota();
  const ctx = await loadPlanContext(db);
  const plan = getTodayPlan(date, ctx);
  const [todaySets, soreness] = await Promise.all([loadSetsForDate(db, date), loadSorenessForDate(db, date)]);
  return {
    date,
    plan,
    sections: buildWorkout(plan, ctx.sessions),
    todaySets,
    soreness,
    exercisesById: indexExercises(ctx.exercises),
  };
}

export default function EntrenarScreen() {
  const { db, data, error, reload } = useDbData(loadWorkout);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">No se pudo cargar la sesión: {error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;
  const { date, plan, sections, todaySets, soreness, exercisesById } = data;

  const shownKeys = new Set(
    sections.flatMap((s) => s.exercises.map((e) => `${s.sessionType}:${e.exercise.id}`)),
  );
  const otherSets = todaySets.filter((s) => !shownKeys.has(`${s.sessionType}:${s.exerciseId}`));
  const skipped = plan.specialization.filter((s) => s.status !== 'toca');

  const confirmDelete = (set: LoggedSet) => {
    Alert.alert('Borrar serie', '¿Borrar esta serie?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () =>
          void deleteSet(db, set.id)
            .then(reload)
            .catch((e: unknown) => Alert.alert('No se pudo borrar', errorMessage(e))),
      },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Body bold>{formatDisplayDate(date)}</Body>
        <DayRoutinePicker date={date} plan={plan} onChanged={reload} />

        {plan.gym && plan.gym.exercises.length === 0 ? (
          <Banner
            tone="info"
            action={{
              label: 'Editar plantilla',
              onPress: () => router.push({ pathname: '/plantilla/[id]', params: { id: String(plan.gym?.routine.id) } }),
            }}
          >
            Elegiste {plan.gym.routine.name}, pero la plantilla está vacía. Agrégale ejercicios para registrarlos aquí.
          </Banner>
        ) : null}
        {sections.length === 0 && !plan.gym ? <Muted>Hoy no hay especialización. Elige una plantilla arriba para registrarla.</Muted> : null}

        {skipped.map((s) => (
          <Muted key={s.muscle}>
            {muscleLabel(s.muscle)}: {SKIPPED_LABELS[s.status as keyof typeof SKIPPED_LABELS]}
            {s.reasons.length > 0 ? ` · ${s.reasons.join(' ')}` : ''}
          </Muted>
        ))}

        {sections.map((section) => (
          <View key={section.key} style={{ gap: 12 }}>
            <Body bold>{section.title}</Body>
            {section.exercises.map((item) => (
              <WorkoutExerciseCard
                key={`${section.key}-${item.exercise.id}`}
                item={item}
                section={section}
                date={date}
                todaySets={todaySets.filter(
                  (s) => s.sessionType === section.sessionType && s.exerciseId === item.exercise.id,
                )}
                severeSoreness={soreness.includes(item.muscle)}
                onChanged={reload}
              />
            ))}
          </View>
        ))}

        {otherSets.length > 0 ? (
          <Card title="Otras series de hoy">
            {otherSets.map((s) => {
              const exercise = exercisesById.get(s.exerciseId);
              return (
                <Row key={s.id}>
                  <Body>
                    {exercise?.name ?? 'Ejercicio'} · {formatSetDetail(s, exercise)}
                  </Body>
                  <View style={{ flex: 1 }} />
                  <IconButton
                    icon="trash-outline"
                    label="Borrar serie"
                    color={colors.dangerText}
                    onPress={() => confirmDelete(s)}
                  />
                </Row>
              );
            })}
          </Card>
        ) : null}

        {plan.gym && plan.gym.exercises.length > 0 ? (
          <Button
            label={`Editar plantilla de ${plan.gym.routine.name}`}
            onPress={() => router.push({ pathname: '/plantilla/[id]', params: { id: String(plan.gym?.routine.id) } })}
          />
        ) : null}
      </Screen>
      <RestTimerBar />
    </View>
  );
}
