import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Switch, View } from 'react-native';

import { APP_VERSION } from '../../src/appInfo';
import { DayRoutinePicker } from '../../src/components/DayRoutinePicker';
import { colors } from '../../src/components/theme';
import { Banner, Body, Button, Card, Muted, Row, Screen } from '../../src/components/ui';
import { formatDisplayDate } from '../../src/domain/dates';
import { formatRepRange } from '../../src/domain/format';
import { jointLabel, muscleLabel } from '../../src/domain/muscles';
import { describeRirTarget, SPECIALIZATION_WEEKS } from '../../src/domain/program';
import { describeDay, type Notice, type SpecializationItem, type TodayPlan } from '../../src/domain/todayPlan';
import type { Joint, MorningStatus } from '../../src/domain/types';
import { errorMessage } from '../../src/hooks/useDbData';
import { useTodayPlan } from '../../src/hooks/useTodayPlan';
import { advanceBlockMaintenance } from '../../src/repositories/blockRepository';
import { saveMorningCheck } from '../../src/repositories/morningCheckRepository';
import { setAtHome } from '../../src/repositories/settingsRepository';

const MORNING_OPTIONS: { status: MorningStatus; label: string }[] = [
  { status: 'mejor', label: 'Mejor' },
  { status: 'igual', label: 'Igual' },
  { status: 'peor', label: 'Peor' },
];

const STATUS_LABELS: Record<SpecializationItem['status'], string> = {
  toca: 'Toca hoy',
  descanso: 'Descanso',
  retirado: 'Fuera del bloque',
  bloqueado: 'Pendiente',
};

export default function HoyScreen() {
  const db = useSQLiteContext();
  const { plan, error, reload } = useTodayPlan();

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">No se pudo cargar el plan: {error}</Banner>
      </Screen>
    );
  }
  if (!plan) return <Screen>{null}</Screen>;

  const answerMorningCheck = async (joint: Joint, status: MorningStatus) => {
    try {
      await saveMorningCheck(db, plan.date, joint, status);
      await reload();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    }
  };

  const toggleAtHome = async (atHome: boolean) => {
    try {
      await setAtHome(db, plan.date, atHome);
      await reload();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    }
  };

  const confirmAdvanceMaintenance = () => {
    const block = plan.block;
    if (!block) return;
    Alert.alert(
      'Adelantar mantenimiento',
      `El bloque ${block.number} pasa a mantenimiento desde hoy. El fin del mantenimiento y los bloques siguientes no cambian.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Adelantar',
          style: 'destructive',
          onPress: () =>
            void advanceBlockMaintenance(db, block.id, plan.date)
              .then(reload)
              .catch((e: unknown) => Alert.alert('No se pudo adelantar', errorMessage(e))),
        },
      ],
    );
  };

  const noticeAction = (n: Notice) => {
    switch (n.action) {
      case 'adelantar_mantenimiento':
        return { label: 'Adelantar mantenimiento', onPress: confirmAdvanceMaintenance };
      case 'confirmar_fisio':
        return { label: 'Ir a Ajustes', onPress: () => router.push('/ajustes') };
      case 'editar_plantilla':
        return plan.gym
          ? {
              label: 'Editar plantilla',
              onPress: () =>
                router.push({ pathname: '/plantilla/[id]', params: { id: String(plan.gym?.routine.id) } }),
            }
          : undefined;
      default:
        return undefined;
    }
  };

  const hasWork =
    plan.specialization.some((s) => s.status === 'toca') || (plan.gym !== null && plan.gym.exercises.length > 0);

  return (
    <Screen>
      <View>
        <Body bold>{formatDisplayDate(plan.date)}</Body>
        <Muted>{phaseLine(plan)}</Muted>
      </View>

      {plan.pendingMorningChecks.map((joint) => (
        <Card key={joint} title={`¿Cómo amaneciste? · ${jointLabel(joint)}`}>
          <Muted>Ayer registraste dolor. Compáralo con ayer.</Muted>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {MORNING_OPTIONS.map((o) => (
              <Button key={o.status} label={o.label} onPress={() => void answerMorningCheck(joint, o.status)} />
            ))}
          </View>
        </Card>
      ))}

      {plan.notices.map((n, i) => (
        <Banner key={`${n.code}-${n.muscle ?? i}`} tone={n.level} action={noticeAction(n)}>
          {n.message}
        </Banner>
      ))}

      <DayRoutinePicker date={plan.date} plan={plan} onChanged={reload} />

      {hasWork ? <Button label="Ir a entrenar" variant="primary" onPress={() => router.navigate('/entrenar')} /> : null}

      {plan.dayKind === 'solo_especializacion' ? (
        <Card title="Hoy sin plantilla">
          <Body>{describeDay(plan)}</Body>
          <Row>
            <View style={{ flex: 1 }}>
              <Body>Hoy entreno en casa</Body>
              <Muted>Usa la variante de la rotación que se hace con mancuernas en casa.</Muted>
            </View>
            <Switch
              accessibilityLabel="Hoy entreno en casa"
              value={plan.atHome}
              onValueChange={(v) => void toggleAtHome(v)}
              trackColor={{ true: colors.primary }}
            />
          </Row>
        </Card>
      ) : null}

      {plan.specialization.length > 0 ? (
        <Card title="Especialización">
          {plan.specialization.map((item) => (
            <SpecializationRow key={item.muscle} item={item} />
          ))}
        </Card>
      ) : null}

      {plan.gym ? (
        <Card title={`Gym: ${plan.gym.routine.name}`}>
          {plan.gym.adjusted ? <Muted>Ajustado por el bloque actual.</Muted> : null}
          {plan.gym.exercises.map((e) => (
            <View key={`${e.exercise.id}-${e.sortOrder}`}>
              <Body>
                {e.exercise.name} · {e.sets} {e.sets === 1 ? 'serie' : 'series'}
                {e.sets !== e.baseSets ? ` (plantilla: ${e.baseSets})` : ''}
              </Body>
              <Muted>
                {formatRepRange(e.exercise)}
                {e.note ? ` · ${e.note}` : ''}
                {e.rirTarget ? ` · ${describeRirTarget(e.rirTarget)}` : ''}
              </Muted>
            </View>
          ))}
        </Card>
      ) : null}
      <Muted>Gym v{APP_VERSION}</Muted>
    </Screen>
  );
}

function SpecializationRow({ item }: { item: SpecializationItem }) {
  return (
    <View style={{ gap: 2, paddingVertical: 4 }}>
      <Body bold>
        {muscleLabel(item.muscle)} · {STATUS_LABELS[item.status]}
        {item.schedule === 'alternos' ? ' (días alternos)' : ''}
      </Body>
      {item.status === 'toca' && item.exercise ? (
        <>
          <Body>
            {item.letter} · {item.exercise.name}
          </Body>
          <Muted>
            {item.sets} series · {item.rirTarget ? describeRirTarget(item.rirTarget) : ''}
            {item.exercise.repMin !== null
              ? ` · ${item.exercise.repMin}–${item.exercise.repMax} reps`
              : ''}
          </Muted>
          {item.exercise.techniqueNote ? <Muted>{item.exercise.techniqueNote}</Muted> : null}
        </>
      ) : null}
      {item.reasons.map((r) => (
        <Muted key={r}>{r}</Muted>
      ))}
    </View>
  );
}

function phaseLine(plan: TodayPlan): string {
  if (plan.phase === 'especializacion' && plan.block) {
    return `Bloque ${plan.block.number} · ${plan.block.name} · Semana ${plan.week} de ${SPECIALIZATION_WEEKS}`;
  }
  if (plan.phase === 'mantenimiento' && plan.block) {
    return `Bloque ${plan.block.number} · ${plan.block.name} · Mantenimiento`;
  }
  return 'Fuera del programa de especialización';
}
