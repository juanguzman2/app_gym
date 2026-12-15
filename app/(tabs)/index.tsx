import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { Banner, Body, Button, Card, Muted, Screen } from '../../src/components/ui';
import { formatDisplayDate } from '../../src/domain/dates';
import { jointLabel, muscleLabel } from '../../src/domain/muscles';
import { describeRirTarget, SPECIALIZATION_WEEKS } from '../../src/domain/program';
import type { SpecializationItem, TodayPlan } from '../../src/domain/todayPlan';
import type { Joint, MorningStatus } from '../../src/domain/types';
import { useTodayPlan } from '../../src/hooks/useTodayPlan';
import { saveMorningCheck } from '../../src/repositories/morningCheckRepository';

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
    await saveMorningCheck(db, plan.date, joint, status);
    await reload();
  };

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
        <Banner key={`${n.code}-${n.muscle ?? i}`} tone={n.level}>
          {n.message}
        </Banner>
      ))}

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
              {e.rirTarget ? <Muted>{describeRirTarget(e.rirTarget)}</Muted> : null}
            </View>
          ))}
        </Card>
      ) : (
        <Muted>Hoy no es día de gimnasio.</Muted>
      )}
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
