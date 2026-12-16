import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { nextUpText, restPhase } from '../domain/rest';
import { formatSeconds, REST_OPTIONS_SECONDS, useRestTimer } from '../store/restTimer';
import { colors, spacing } from './theme';
import { Chip, IconButton, Row } from './ui';

/**
 * Temporizador de descanso, fijo abajo en Entrenar. Al empezar programa los
 * avisos (prepárate al 80 % y ¡a entrenar! al final) y la cuenta regresiva en
 * la barra de notificaciones.
 */
export function RestTimerBar() {
  const { seconds, endsAt, total, context, alarm, start, restart, stop, choose } = useRestTimer();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [endsAt]);

  const remaining = endsAt === null ? null : (endsAt - now) / 1000;
  const phase = remaining === null ? null : restPhase(remaining, total);

  return (
    <View style={[styles.bar, phase === 'preparate' && styles.prepare, phase === 'terminado' && styles.finished]}>
      {remaining === null ? (
        <Row wrap>
          <Text style={styles.label}>Descanso</Text>
          {REST_OPTIONS_SECONDS.map((s) => (
            <Chip key={s} label={formatSeconds(s)} selected={s === seconds} onPress={() => choose(s)} />
          ))}
          <IconButton icon="play" label="Empezar descanso" onPress={() => start()} color={colors.primary} />
        </Row>
      ) : (
        <>
          <Row>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.time,
                  phase === 'preparate' && { color: colors.warningText },
                  phase === 'terminado' && { color: colors.successText },
                ]}
              >
                {phase === 'terminado'
                  ? '¡A la siguiente serie!'
                  : `${formatSeconds(remaining)}${phase === 'preparate' ? ' · Prepárate' : ''}`}
              </Text>
              <Text style={styles.next} numberOfLines={1}>
                {nextUpText(context)}
              </Text>
            </View>
            {phase !== 'terminado' ? <IconButton icon="refresh" label="Reiniciar" onPress={restart} /> : null}
            <IconButton icon="close" label="Parar descanso" onPress={stop} />
          </Row>
          {alarm === 'sin_permiso' ? (
            <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()}>
              <Text style={styles.permission}>
                Sin permiso de notificaciones no suenan los avisos. Toca aquí para activarlas.
              </Text>
            </Pressable>
          ) : null}
        </>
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
  prepare: { backgroundColor: colors.warning },
  finished: { backgroundColor: colors.success },
  label: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  time: { fontSize: 22, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  next: { fontSize: 13, color: colors.muted },
  permission: { fontSize: 13, color: colors.dangerText, marginTop: spacing.xs },
});
