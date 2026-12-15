import { router } from 'expo-router';
import { View } from 'react-native';

import { colors } from '../../src/components/theme';
import { Banner, Body, Button, Card, Divider, LinkRow, Muted, Row, Screen } from '../../src/components/ui';
import { findBlockPosition, sortBlocks } from '../../src/domain/blocks';
import { describeWeekdays, formatDisplayDate, isoWeekday, todayInBogota, weekdayShort } from '../../src/domain/dates';
import { formatRepRange } from '../../src/domain/format';
import { muscleLabel } from '../../src/domain/muscles';
import { SPECIALIZATION_WEEKS } from '../../src/domain/program';
import { rotationTable } from '../../src/domain/rotation';
import { describeRoutineAdjustment, gymAdjustment } from '../../src/domain/routineAdjustments';
import { indexExercises } from '../../src/domain/sessions';
import { typicalWeek } from '../../src/domain/todayPlan';
import type { Block, HomeOk, Routine, RoutineKind } from '../../src/domain/types';
import { useDbData } from '../../src/hooks/useDbData';
import { loadPlanContext } from '../../src/repositories/planRepository';

export default function ProgramaScreen() {
  const { data: ctx, error } = useDbData(loadPlanContext);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">No se pudo cargar el programa: {error}</Banner>
      </Screen>
    );
  }
  if (!ctx) return <Screen>{null}</Screen>;

  const today = todayInBogota();
  const position = findBlockPosition(today, ctx.blocks);
  const byId = indexExercises(ctx.exercises);

  return (
    <Screen>
      <Card title="Plantillas del gym">
        <Muted>Toca una plantilla para agregar ejercicios, cambiar series, el orden o los días.</Muted>
        {ctx.routines.map((r) => (
          <LinkRow
            key={r.id}
            title={r.name}
            subtitle={routineSummary(r)}
            onPress={() => router.push({ pathname: '/plantilla/[id]', params: { id: String(r.id) } })}
          />
        ))}
      </Card>

      <Card title="Semana tipo (durante los bloques)">
        {typicalWeek(ctx.routines).map((day) => (
          <Row key={day.weekday}>
            <Body bold style={{ width: 44 }}>
              {weekdayShort(day.weekday)}
            </Body>
            <Body style={{ flex: 1, color: isoWeekday(today) === day.weekday ? colors.primary : colors.text }}>
              {day.text}
            </Body>
          </Row>
        ))}
        <Muted>
          Hombro lateral y gemelos al inicio; bíceps y tríceps al final en los días de upper. Los días sin gym puedes
          marcar «Hoy entreno en casa» en Hoy.
        </Muted>
      </Card>

      <Card title="Rotación A–D">
        <Muted>Toca un ejercicio para editarlo o «Cambiar» para poner otro en esa letra.</Muted>
        {rotationTable(ctx.rotation, byId).map((row, i) => (
          <View key={row.muscle} style={{ gap: 4 }}>
            {i > 0 ? <Divider /> : null}
            <Body bold>{muscleLabel(row.muscle)}</Body>
            {row.entries.map(({ letter, exercise }) => (
              <LinkRow
                key={letter}
                title={`${letter} · ${exercise?.name ?? 'Sin ejercicio'}`}
                subtitle={exercise ? `${formatRepRange(exercise)} · en casa: ${HOME_LABELS[exercise.homeOk]}` : undefined}
                onPress={() =>
                  exercise
                    ? router.push({ pathname: '/ejercicio/[id]', params: { id: String(exercise.id) } })
                    : router.push({
                        pathname: '/elegir-ejercicio',
                        params: { destino: 'rotacion', muscle: row.muscle, letter },
                      })
                }
                right={
                  <Button
                    label="Cambiar"
                    onPress={() =>
                      router.push({
                        pathname: '/elegir-ejercicio',
                        params: { destino: 'rotacion', muscle: row.muscle, letter },
                      })
                    }
                  />
                }
              />
            ))}
          </View>
        ))}
      </Card>

      <Card title="Bloques">
        {sortBlocks(ctx.blocks).map((block) => (
          <BlockRow
            key={block.id}
            block={block}
            physioOkCalves={ctx.physioOkCalves}
            current={position.block?.id === block.id}
            phaseLine={
              position.block?.id === block.id
                ? position.phase === 'especializacion'
                  ? `Ahora: semana ${position.week} de ${SPECIALIZATION_WEEKS}`
                  : 'Ahora: mantenimiento'
                : null
            }
          />
        ))}
        <Muted>
          El bloque termina en su fecha aunque te sientas bien. Si la app detecta fatiga, te ofrece adelantar el
          mantenimiento desde Hoy.
        </Muted>
      </Card>

      <LinkRow
        title="Todos los ejercicios"
        subtitle="Crear o editar ejercicios"
        onPress={() => router.push({ pathname: '/elegir-ejercicio', params: { destino: 'editar' } })}
      />
    </Screen>
  );
}

function routineSummary(r: Routine): string {
  const sets = r.exercises.reduce((sum, e) => sum + e.targetSets, 0);
  const content =
    r.exercises.length === 0
      ? 'Vacía: agrégale ejercicios'
      : `${r.exercises.length} ${r.exercises.length === 1 ? 'ejercicio' : 'ejercicios'} · ${sets} series`;
  return `${describeWeekdays(r.weekdays)} · ${content}`;
}

const HOME_LABELS: Record<HomeOk, string> = { si: 'sí', no: 'no', con_banco: 'con banco' };

function BlockRow({
  block,
  current,
  phaseLine,
  physioOkCalves,
}: {
  block: Block;
  current: boolean;
  phaseLine: string | null;
  physioOkCalves: boolean;
}) {
  const describe = (phase: 'especializacion' | 'mantenimiento', kind: RoutineKind) =>
    describeRoutineAdjustment(gymAdjustment({ phase, block, kind, physioOkCalves }), muscleLabel).join(' · ');
  const upper = describe('especializacion', 'upper');
  const lower = describe('especializacion', 'lower');
  return (
    <Card highlighted={current}>
      <Row>
        <Body bold>
          Bloque {block.number} · {block.muscles.map(muscleLabel).join(' + ')}
        </Body>
      </Row>
      {phaseLine ? <Banner tone="info">{phaseLine}</Banner> : null}
      <Muted>
        Especialización: {formatDisplayDate(block.startDate)} → {formatDisplayDate(block.endDate)}
      </Muted>
      <Muted>
        Mantenimiento: {formatDisplayDate(block.maintStartDate)} → {formatDisplayDate(block.maintEndDate)}
      </Muted>
      {upper === lower ? (
        <Body>Upper y lower: {upper}</Body>
      ) : (
        <>
          <Body>Upper: {upper}</Body>
          <Body>Lower: {lower}</Body>
        </>
      )}
      <Muted>En mantenimiento: {describe('mantenimiento', 'upper')}</Muted>
    </Card>
  );
}
