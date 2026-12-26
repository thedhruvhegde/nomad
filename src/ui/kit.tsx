import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, face, MAX_WIDTH, radius, space, type, type TypeName } from './theme';

type Tone = 'ink' | 'charcoal' | 'body' | 'mute' | 'onDark' | 'onDarkMute';
export function T({ as = 'body', tone = 'ink', style, ...p }: TextProps & { as?: TypeName; tone?: Tone; children: ReactNode }) {
  return <Text maxFontSizeMultiplier={type[as].fontSize >= 30 ? 1.2 : 1.6} {...p} style={[type[as], { color: color[tone] }, style]} />;
}

type ButtonProps = { label: string; onPress(): void; kind?: 'primary' | 'secondary' | 'onDark'; small?: boolean; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle> };
/** Black pill for the one main action; outlined pill for everything beside it. */
export function Button({ label, onPress, kind = 'primary', small, disabled, busy, style }: ButtonProps) {
  const off = disabled || busy;
  const dark = kind === 'primary' && !disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off, busy }} disabled={off} onPress={onPress} hitSlop={small ? 6 : 0}
      style={({ pressed }) => [s.button, small ? s.small : s.large, kind === 'secondary' && s.outline, { backgroundColor: disabled ? color.soft : dark ? (pressed ? '#262626' : color.ink) : pressed ? color.soft : color.canvas }, style]}>
      {busy ? <ActivityIndicator color={dark ? color.onDark : color.ink} /> : <T as={small ? 'smallStrong' : 'strong'} numberOfLines={1} tone={disabled ? 'body' : dark ? 'onDark' : 'ink'}>{label}</T>}
    </Pressable>
  );
}

export function Link({ label, onPress, tone = 'ink', as = 'small' }: { label: string; onPress(): void; tone?: Tone; as?: TypeName }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={12}><T as={as} tone={tone} style={{ textDecorationLine: 'underline' }}>{label}</T></Pressable>;
}

/** Selectable pill: black when on, soft gray when off. */
export function Chip({ label, on, onPress, disabled }: { label: string; on?: boolean; onPress(): void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on, disabled }} disabled={disabled} onPress={onPress} hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [s.chip, { backgroundColor: on ? color.ink : pressed ? color.hairline : '#f5f5f5' }]}>
      <T as="smallStrong" tone={on ? 'onDark' : disabled ? 'mute' : 'ink'}>{label}</T>
    </Pressable>
  );
}
/** One line of pills that scrolls to the screen edge instead of wrapping into a grid. */
export function Pills({ children, inset = space.xl }: { children: ReactNode; inset?: number }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -inset, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: inset, gap: space.sm }}>{children}</ScrollView>;
}

export function Field({ label, hideLabel, style, pill = true, ...p }: TextInputProps & { label: string; hideLabel?: boolean; pill?: boolean }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: space.sm }}>
      {!hideLabel && <T as="smallStrong">{label}</T>}
      <TextInput accessibilityLabel={label} placeholderTextColor={color.body} selectionColor={color.ink} maxFontSizeMultiplier={1.4} {...p}
        onFocus={(e) => { setFocus(true); p.onFocus?.(e); }} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
        style={[face.sans(400), s.input, { borderRadius: pill ? radius.full : radius.lg, borderColor: focus ? color.ink : color.hairline }, style]} />
    </View>
  );
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ paddingHorizontal: space.xl, paddingTop: space.section, gap: space.lg }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.lg }}>
        <T as="subheading" accessibilityRole="header">{title}</T>{right}
      </View>
      {children}
    </View>
  );
}
export function Row({ children, onPress, label, last }: { children: ReactNode; onPress?(): void; label?: string; last?: boolean }) {
  const body = [s.row, !last && { borderBottomWidth: 1, borderColor: color.hairline }];
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [body, pressed && { opacity: 0.5 }]}>{children}</Pressable>
    : <View style={body}>{children}</View>;
}
export function Screen({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.canvas }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ paddingTop: inset.top, paddingBottom: inset.bottom + space.section, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
      {children}
    </ScrollView>
  );
}
export function Heading({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.lg, paddingHorizontal: space.xl, minHeight: 72 }}>
      <T as="title" numberOfLines={1} style={{ flexShrink: 1 }} accessibilityRole="header">{title}</T>{right}
    </View>
  );
}
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return <View accessible={false} style={{ width: size, height: size, borderRadius: size, backgroundColor: '#f5f5f5', alignItems: 'center', justifyContent: 'center' }}><T maxFontSizeMultiplier={1} style={[face.display(600), { fontSize: size * 0.42, lineHeight: size * 0.6 }]}>{(name[0] ?? '?').toUpperCase()}</T></View>;
}
/** DESIGN.md's terminal-card: the receipt for a drive. */
export function TerminalCard({ children }: { children: ReactNode }) {
  return (
    <View style={{ borderWidth: 1, borderColor: color.hairline, borderRadius: radius.lg, padding: space.lg, gap: space.lg, backgroundColor: color.canvas }}>
      <View style={{ flexDirection: 'row', gap: space.xs }} accessible={false}>{[color.red, color.yellow, color.green].map((c) => <View key={c} style={{ width: 12, height: 12, borderRadius: 12, backgroundColor: c }} />)}</View>
      {children}
    </View>
  );
}
/** White panel that sits over a map. */
export function Sheet({ children, bottom }: { children: ReactNode; bottom: number }) {
  return <View style={[s.sheet, { paddingBottom: bottom + space.xl }]}>{children}</View>;
}

const s = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, borderWidth: 1, borderColor: 'transparent' },
  large: { height: 48, paddingHorizontal: 24 },
  small: { height: 36, paddingHorizontal: 20 },
  outline: { borderColor: color.hairlineStrong },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 48, borderWidth: 1, paddingHorizontal: 20, paddingVertical: 12, color: color.ink, fontSize: 16, backgroundColor: color.canvas },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  sheet: { backgroundColor: color.canvas, borderTopLeftRadius: 12, borderTopRightRadius: 12, borderWidth: 1, borderBottomWidth: 0, borderColor: color.hairline, marginTop: -12, paddingTop: space.xl, paddingHorizontal: space.xl, gap: space.lg, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
});
