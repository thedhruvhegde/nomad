import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feel } from '../lib/feel';
import { color, face, MAX_WIDTH, radius, space, type, type TypeName } from './theme';

type Tone = 'ink' | 'charcoal' | 'body' | 'mute' | 'onDark' | 'onDarkMute';
export function T({ as = 'body', tone = 'ink', style, ...p }: TextProps & { as?: TypeName; tone?: Tone; children: ReactNode }) {
  return <Text maxFontSizeMultiplier={type[as].fontSize >= 30 ? 1.2 : 1.6} {...p} style={[type[as], { color: color[tone] }, style]} />;
}

const APressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 20, stiffness: 420, mass: 0.6 };
/** Everything tappable gives a little under the finger and springs back. */
export function Touch({ style, give = 0.97, touch, onPress, ...p }: Omit<PressableProps, 'style' | 'onPressIn' | 'onPressOut'> & { style?: StyleProp<ViewStyle>; give?: number; touch?: 'pick' | 'press' }) {
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * (1 - give) }], opacity: 1 - down.value * 0.2 }));
  return <APressable {...p} style={[style, move]} onPressIn={() => { down.value = withSpring(1, SPRING); }} onPressOut={() => { down.value = withSpring(0, SPRING); }} onPress={(e) => { if (touch) feel(touch); onPress?.(e); }} />;
}

type ButtonProps = { label: string; onPress(): void; kind?: 'primary' | 'secondary' | 'onDark'; small?: boolean; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle> };
/** Black pill for the one main action; outlined pill for everything beside it. */
export function Button({ label, onPress, kind = 'primary', small, disabled, busy, style }: ButtonProps) {
  const off = disabled || busy;
  const dark = kind === 'primary' && !disabled;
  return (
    <Touch touch="press" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off, busy }} disabled={off} onPress={onPress} hitSlop={small ? 6 : 0}
      style={[s.button, small ? s.small : s.large, kind === 'secondary' && s.outline, { backgroundColor: disabled ? color.soft : dark ? color.ink : color.canvas }, style]}>
      {busy ? <ActivityIndicator color={dark ? color.onDark : color.ink} /> : <T as={small ? 'smallStrong' : 'strong'} numberOfLines={1} tone={disabled ? 'body' : dark ? 'onDark' : 'ink'}>{label}</T>}
    </Touch>
  );
}

export function Link({ label, onPress, tone = 'ink', as = 'small' }: { label: string; onPress(): void; tone?: Tone; as?: TypeName }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={12}><T as={as} tone={tone} style={{ textDecorationLine: 'underline' }}>{label}</T></Pressable>;
}

/** Selectable pill: black when on, soft gray when off. */
export function Chip({ label, on, onPress, disabled }: { label: string; on?: boolean; onPress(): void; disabled?: boolean }) {
  return (
    <Touch touch="pick" give={0.94} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on, disabled }} disabled={disabled} onPress={onPress} hitSlop={{ top: 4, bottom: 4 }}
      style={[s.chip, { backgroundColor: on ? color.ink : '#f5f5f5' }]}>
      <T as="smallStrong" tone={on ? 'onDark' : disabled ? 'mute' : 'ink'}>{label}</T>
    </Touch>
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
    ? <Touch give={0.985} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={body}>{children}</Touch>
    : <View style={body}>{children}</View>;
}
/** A labeled on/off setting. */
export function Toggle({ label, hint, on, onChange, last }: { label: string; hint?: string; on: boolean; onChange(on: boolean): void; last?: boolean }) {
  return (
    <Row last={last}>
      <View style={{ flex: 1 }}><T as="strong">{label}</T>{hint ? <T as="small" tone="body">{hint}</T> : null}</View>
      <Switch accessibilityLabel={label} value={on} onValueChange={(v) => { onChange(v); feel('pick'); }} trackColor={{ true: color.ink, false: color.hairline }} thumbColor={color.canvas} {...(Platform.OS === 'web' ? { activeThumbColor: color.canvas } : null)} ios_backgroundColor={color.hairline} />
    </Row>
  );
}
/** Pulsing placeholder rows, so a list keeps its shape while it loads. */
export function Loading({ rows = 3 }: { rows?: number }) {
  const pulse = useSharedValue(1);
  useEffect(() => { pulse.value = withRepeat(withTiming(0.45, { duration: 700 }), -1, true); }, []);
  const fade = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View accessibilityLabel="Loading" style={fade}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={s.row}>
          <View style={{ width: 40, height: 40, borderRadius: 40, backgroundColor: '#f0f0f0' }} />
          <View style={{ height: 14, borderRadius: 14, width: `${50 - i * 8}%`, backgroundColor: '#f0f0f0' }} />
        </View>
      ))}
    </Animated.View>
  );
}
export function Screen({ children, onRefresh }: { children: ReactNode; onRefresh?(): Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const inset = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.canvas }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      refreshControl={onRefresh && Platform.OS !== 'web' ? <RefreshControl tintColor={color.ink} refreshing={busy} onRefresh={() => { setBusy(true); void onRefresh().finally(() => setBusy(false)); }} /> : undefined}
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
  return <Animated.View layout={Platform.OS === 'web' ? undefined : LinearTransition.duration(240)} style={[s.sheet, { paddingBottom: bottom + space.xl }]}>{children}</Animated.View>;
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
