import { StyleSheet, Text, View } from 'react-native';

import {
  DIET_SCENARIOS,
  describeBar,
  formatGrams,
  formatInt,
  type BarProgress,
  type DietScenario,
} from '../domain/diet';
import { colors, spacing } from './theme';
import { Chip, Row } from './ui';

/** Escenario (déficit / mantenimiento / volumen) y las barras de kcal y macros. Va fijo arriba en Dieta. */
export function DietSummary({
  bars,
  scenario,
  onScenario,
}: {
  bars: BarProgress[];
  scenario: DietScenario;
  onScenario: (scenario: DietScenario) => void;
}) {
  const [kcal, ...macros] = bars;
  return (
    <View style={styles.container}>
      <Row wrap>
        {DIET_SCENARIOS.map((s) => (
          <Chip key={s.value} label={s.label} selected={scenario === s.value} onPress={() => onScenario(s.value)} />
        ))}
      </Row>
      {kcal ? <Bar bar={kcal} big /> : null}
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        {macros.map((m) => (
          <View key={m.key} style={{ flex: 1 }}>
            <Bar bar={m} />
          </View>
        ))}
      </Row>
    </View>
  );
}

function Bar({ bar, big }: { bar: BarProgress; big?: boolean }) {
  const isKcal = bar.unit === 'kcal';
  const fill = isKcal
    ? bar.over
      ? colors.dangerText
      : bar.ratio >= 0.999
        ? colors.successText
        : colors.primary
    : bar.over
      ? colors.warningText
      : colors.successText;
  const fmt = isKcal ? formatInt : formatGrams;
  const pct = Math.round(Math.min(bar.ratio, 1) * 100);
  return (
    <View
      style={{ gap: 3 }}
      accessible
      accessibilityLabel={`${bar.label}: ${fmt(bar.consumed)} de ${fmt(bar.target)} ${bar.unit}. ${describeBar(bar)}`}
    >
      {/* Kcal: etiqueta y número en una línea. Macros (un tercio del ancho): uno debajo del otro. */}
      <View style={big ? styles.labels : undefined}>
        <Text style={[styles.label, big && styles.labelBig]} numberOfLines={1}>
          {bar.label}
        </Text>
        <Text style={[styles.value, big && styles.valueBig]} numberOfLines={1}>
          {fmt(bar.consumed)} / {fmt(bar.target)}
          {isKcal ? ' kcal' : ' g'}
        </Text>
      </View>
      <View style={[styles.track, { height: big ? 14 : 8 }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: fill }]} />
      </View>
      <Text style={[styles.hint, bar.over && { color: isKcal ? colors.dangerText : colors.warningText }]} numberOfLines={1}>
        {describeBar(bar)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  labels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 4 },
  label: { fontSize: 12, fontWeight: '600', color: colors.muted, flexShrink: 1 },
  labelBig: { fontSize: 15, color: colors.text },
  value: { fontSize: 12, color: colors.text, fontVariant: ['tabular-nums'] },
  valueBig: { fontSize: 16, fontWeight: '700' },
  track: { backgroundColor: colors.background, borderRadius: 7, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 7 },
  hint: { fontSize: 11, color: colors.muted },
});
