import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {children}
    </ScrollView>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Body({ children, bold }: { children: ReactNode; bold?: boolean }) {
  return <Text style={[styles.body, bold && styles.bold]}>{children}</Text>;
}

export type BannerTone = 'info' | 'aviso' | 'alerta' | 'ok';

const TONES: Record<BannerTone, { bg: string; fg: string }> = {
  info: { bg: colors.info, fg: colors.infoText },
  aviso: { bg: colors.warning, fg: colors.warningText },
  alerta: { bg: colors.danger, fg: colors.dangerText },
  ok: { bg: colors.success, fg: colors.successText },
};

export function Banner({ tone, children }: { tone: BannerTone; children: ReactNode }) {
  const t = TONES[tone];
  return (
    <View style={[styles.banner, { backgroundColor: t.bg }]}>
      <Text style={[styles.body, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, selected && styles.buttonSelected, pressed && styles.pressed]}
    >
      <Text style={[styles.buttonText, selected && styles.buttonTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  bold: { fontWeight: '600' },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  banner: { borderRadius: 10, padding: spacing.md },
  button: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  buttonSelected: { backgroundColor: colors.primary },
  pressed: { opacity: 0.6 },
  buttonText: { color: colors.primary, fontWeight: '600', fontSize: 15 },
  buttonTextSelected: { color: '#FFFFFF' },
});
