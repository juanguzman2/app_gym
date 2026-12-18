import { useSQLiteContext } from 'expo-sqlite';
import { Alert } from 'react-native';

import type { IsoDate } from '../domain/types';
import { routineChoiceHint, type TodayPlan } from '../domain/todayPlan';
import { errorMessage } from '../hooks/useDbData';
import { setDayRoutine } from '../repositories/planRepository';
import { Card, Chip, Muted, Row } from './ui';

/** "¿Qué plantilla haces hoy?": no hay plantilla por defecto, Juan la elige. */
export function DayRoutinePicker({
  date,
  plan,
  onChanged,
}: {
  date: IsoDate;
  plan: Pick<TodayPlan, 'dayKind' | 'routineChoice'>;
  onChanged: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const { options, chosen } = plan.routineChoice;

  const pick = async (routineId: number | null) => {
    try {
      await setDayRoutine(db, date, routineId);
      await onChanged();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    }
  };

  return (
    <Card title="¿Qué plantilla haces hoy?">
      <Row wrap>
        {options.map((r) => (
          <Chip
            key={r.id}
            label={r.name}
            selected={chosen?.id === r.id}
            onPress={() => void pick(chosen?.id === r.id ? null : r.id)}
          />
        ))}
      </Row>
      <Muted>{routineChoiceHint(plan)}</Muted>
    </Card>
  );
}
