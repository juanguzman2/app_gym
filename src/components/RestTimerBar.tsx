import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatSeconds, REST_OPTIONS_SECONDS, useRestTimer } from '../store/restTimer';
import { colors, spacing } from './theme';
import { Chip, IconButton, Row } from './ui';

/** Temporizador de descanso simple, fijo abajo en Entrenar. */
export function RestTimerBar() {
  const { seconds, endsAt, start, stop, choose } = useRestTimer();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [endsAt]);

  const remaining = endsAt === null ? null : (endsAt - now) / 1000;
  const finished = remaining !== null && remaining <= 0;

  return (
    <View style={[styles.bar, finished && styles.finished]}>
      {remaining === null ? (
        <Row wrap>
          <Text style={styles.label}>Descanso</Text>
          {REST_OPTIONS_SECONDS.map((s) => (
            <Chip key={s} label={formatSeconds(s)} selected={s === seconds} onPress={() => choose(s)} />
          ))}
          <IconButton icon="play" label="Empezar descanso" onPress={() => start()} color={colors.primary} />
        </Row>
      ) : (
        <Row>
          <Text style={[styles.time, finished && { color: colors.successText }]}>
            {finished ? '¡A la siguiente serie!' : formatSeconds(remaining)}
          </Text>
          <View style={{ flex: 1 }} />
          {!finished ? <IconButton icon="refresh" label="Reiniciar" onPress={() => start()} /> : null}
          <IconButton icon="close" label="Parar descanso" onPress={stop} />
        </Row>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  finished: { backgroundColor: colors.success },
  label: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  time: { fontSize: 22, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
});
