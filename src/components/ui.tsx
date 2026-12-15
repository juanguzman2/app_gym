import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { addDaysIso, formatDmy, parseDmy, todayInBogota } from '../domain/dates';
import type { IsoDate } from '../domain/types';
import { colors, spacing } from './theme';

/** Pantalla con scroll. Los toques funcionan aunque el teclado esté abierto. */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Card({
  title,
  right,
  highlighted,
  children,
}: {
  title?: string;
  right?: ReactNode;
  highlighted?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.card, highlighted && styles.cardHighlighted]}>
      {title || right ? (
        <View style={styles.cardHeader}>
          {title ? <Text style={[styles.cardTitle, { flex: 1 }]}>{title}</Text> : <View style={{ flex: 1 }} />}
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Row({
  children,
  gap = spacing.sm,
  wrap,
  style,
}: {
  children: ReactNode;
  gap?: number;
  wrap?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap && { flexWrap: 'wrap' }, style]}>
      {children}
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Body({ children, bold, style }: { children: ReactNode; bold?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, bold && styles.bold, style]}>{children}</Text>;
}

export type BannerTone = 'info' | 'aviso' | 'alerta' | 'ok';

const TONES: Record<BannerTone, { bg: string; fg: string }> = {
  info: { bg: colors.info, fg: colors.infoText },
  aviso: { bg: colors.warning, fg: colors.warningText },
  alerta: { bg: colors.danger, fg: colors.dangerText },
  ok: { bg: colors.success, fg: colors.successText },
};

export function Banner({
  tone,
  children,
  action,
}: {
  tone: BannerTone;
  children: ReactNode;
  action?: { label: string; onPress: () => void };
}) {
  const t = TONES[tone];
  return (
    <View style={[styles.banner, { backgroundColor: t.bg }]}>
      <Text style={[styles.body, { color: t.fg }]}>{children}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          hitSlop={8}
          style={({ pressed }) => [styles.bannerAction, { borderColor: t.fg }, pressed && styles.pressed]}
        >
          <Text style={{ color: t.fg, fontWeight: '700' }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  selected,
  variant = 'outline',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  variant?: 'outline' | 'primary' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const filled = selected || variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        filled && styles.buttonSelected,
        variant === 'danger' && styles.buttonDanger,
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          filled && styles.buttonTextSelected,
          variant === 'danger' && { color: colors.dangerText },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  color = colors.text,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={color} />
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  hint,
  style,
}: {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 4 }, style]}>
      {label ? <Label>{label}</Label> : null}
      <TextInput
        accessibilityLabel={label ?? placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        keyboardType={keyboardType}
        multiline={multiline}
        style={[styles.input, multiline && { minHeight: 64, textAlignVertical: 'top' }]}
      />
      {hint ? <Muted>{hint}</Muted> : null}
    </View>
  );
}

/** − 3 + */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 20,
  suffix,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  return (
    <Row gap={spacing.xs}>
      <IconButton icon="remove" label="Menos" disabled={value <= min} onPress={() => onChange(value - 1)} />
      <Text style={[styles.body, styles.bold, { minWidth: 22, textAlign: 'center' }]}>{value}</Text>
      <IconButton icon="add" label="Más" disabled={value >= max} onPress={() => onChange(value + 1)} />
      {suffix ? <Muted>{suffix}</Muted> : null}
    </Row>
  );
}

/** Fila que se toca para abrir otra pantalla. */
export function LinkRow({
  title,
  subtitle,
  onPress,
  right,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  right?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.body}>{title}</Text>
        {subtitle ? <Muted>{subtitle}</Muted> : null}
      </View>
      {right}
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

/** Hoy / Ayer / Antier o una fecha escrita como dd/mm/aaaa. `null` si lo escrito no es una fecha. */
export function DateField({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: IsoDate | null;
  onChange: (date: IsoDate | null) => void;
}) {
  const today = todayInBogota();
  const [text, setText] = useState(value ? formatDmy(value) : '');
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    setPrevValue(value);
    if (value) setText(formatDmy(value));
  }
  const quick = [
    { label: 'Hoy', date: today },
    { label: 'Ayer', date: addDaysIso(today, -1) },
    { label: 'Antier', date: addDaysIso(today, -2) },
  ];
  return (
    <View style={{ gap: 4 }}>
      {label ? <Label>{label}</Label> : null}
      <Row wrap>
        {quick.map((q) => (
          <Chip key={q.label} label={q.label} selected={value === q.date} onPress={() => onChange(q.date)} />
        ))}
        <TextInput
          accessibilityLabel="Fecha (dd/mm/aaaa)"
          value={text}
          onChangeText={(t) => {
            setText(t);
            onChange(parseDmy(t));
          }}
          placeholder="dd/mm/aaaa"
          placeholderTextColor={colors.faint}
          keyboardType="numbers-and-punctuation"
          style={[styles.input, { flex: 1, minWidth: 120 }]}
        />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 48, gap: spacing.md },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardHighlighted: { borderColor: colors.primary, borderWidth: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  bold: { fontWeight: '600' },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  banner: { borderRadius: 10, padding: spacing.md, gap: spacing.sm },
  bannerAction: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
  },
  button: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  buttonSelected: { backgroundColor: colors.primary },
  buttonDanger: { borderColor: colors.dangerText, backgroundColor: 'transparent' },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.6 },
  buttonText: { color: colors.primary, fontWeight: '600', fontSize: 15 },
  buttonTextSelected: { color: '#FFFFFF' },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 14 },
  chipTextSelected: { color: '#FFFFFF', fontWeight: '600' },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.card,
  },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
