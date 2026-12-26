import { memo, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { feel } from '../lib/feel';
import { duration } from '../core/pomodoro';
import { contributionGrid, slices } from '../core/stats';
import outline from '../data/outline.json';
import { Camel } from './art';
import { T } from './kit';
import type { mapOf } from './ProfileView';
import { color, radius } from './theme';

type Mapped = ReturnType<typeof mapOf>;
/** Everywhere someone has been, framed to fit, drawn over state lines. */
const CardMap = memo(function CardMap({ m, width, height }: { m: Mapped; width: number; height: number }) {
  const k = outline.k;
  const [w, s, e, n] = m.bounds ?? [-125, 24, -66, 50];
  const least = m.cities.length > 1 ? 4 : 14; // a lone city needs its neighbors for context
  const spanX = Math.max((e - w) * k * 1.6, least), spanY = Math.max((n - s) * 1.8, (least * height) / width);
  const unit = Math.max(spanX / width, spanY / height); // degrees per point
  const x0 = ((w + e) / 2) * k - (unit * width) / 2, y0 = -(n + s) / 2 - (unit * height) / 2;
  const paths = m.routes.map((r) => 'M' + r.path.map(([x, y]) => `${(x * k).toFixed(3)} ${(-y).toFixed(3)}`).join('L')).join('');
  return (
    <Svg width={width} height={height} viewBox={`${x0} ${y0} ${unit * width} ${unit * height}`} accessible={false}>
      <Path d={outline.d} fill="none" stroke="#4a4a4a" strokeWidth={unit} strokeLinejoin="round" />
      {paths ? <Path d={paths} fill="none" stroke={color.gold} strokeOpacity={0.75} strokeWidth={unit * 2} strokeLinejoin="round" strokeLinecap="round" /> : null}
      {m.cities.map(({ city }) => <Circle key={city.id} cx={city.at[0] * k} cy={-city.at[1]} r={unit * 4} fill={color.gold} stroke={color.dark} strokeWidth={unit * 1.5} />)}
    </Svg>
  );
});
const Fact = ({ value, label }: { value: string; label: string }) => (
  <View style={{ flex: 1 }}><T as="subheading" tone="onDark" numberOfLines={1} adjustsFontSizeToFit>{value}</T><T as="caption" tone="onDarkMute">{label}</T></View>
);
const SHADE = ['#262626', '#525252', '#8a8a8a', '#c4c4c4', '#ffffff'];
const H = 440;

/** The one dark surface in the app. Front: the map. Tap to turn it over for the study record. */
export function ProfileCard({ name, bio, m, focusS, miles, streak, days, tags, today, since }: {
  name: string; bio: string; m: Mapped; focusS: number; miles: number; streak: number; days: Record<string, number>; tags: [string, number][]; today: string; since?: string;
}) {
  const [back, setBack] = useState(false);
  const [width, setWidth] = useState(0);
  const turn = useSharedValue(0);
  const front = useAnimatedStyle(() => ({ transform: [{ perspective: 1200 }, { rotateY: `${interpolate(turn.value, [0, 1], [0, 180])}deg` }], opacity: turn.value < 0.5 ? 1 : 0 }));
  const rear = useAnimatedStyle(() => ({ transform: [{ perspective: 1200 }, { rotateY: `${interpolate(turn.value, [0, 1], [180, 360])}deg` }], opacity: turn.value < 0.5 ? 0 : 1 }));
  const flip = () => { feel('press'); turn.value = withSpring(back ? 0 : 1, { damping: 18, stiffness: 120 }); setBack(!back); };
  const grid = useMemo(() => contributionGrid(days, today, 18), [days, today]);
  const cell = width ? (width - 48 - 17 * 4) / 18 : 0;
  const parts = slices(tags, 4), total = parts.reduce((s, [, n]) => s + n, 0);
  const face = (style: object, hidden: boolean, children: ReactNode) => (
    <Animated.View accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} aria-hidden={hidden} style={[StyleSheet.absoluteFill, { backgroundColor: color.dark, borderRadius: radius.lg, overflow: 'hidden', backfaceVisibility: 'hidden' }, style]}>{children}</Animated.View>
  );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}'s card, ${back ? 'study record' : 'map'} side`} accessibilityHint="Turns the card over" onPress={flip}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ height: H }}>
      {face(front, back, <>
        {width > 0 && <View style={{ position: 'absolute', top: 0, left: 0 }}><CardMap m={m} width={width} height={288} /></View>}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24 }}><Camel size={36} tint={color.onDark} solid /><T as="caption" tone="onDarkMute">{since ?? 'Tap to turn over'}</T></View>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 24, paddingTop: 20, gap: 16, backgroundColor: color.dark }}>
          <View style={{ gap: 4 }}>
            <T as="heading" tone="onDark" numberOfLines={1}>{name}</T>
            {bio ? <T as="small" tone="onDarkMute" numberOfLines={2}>{bio}</T> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}><Fact value={duration(focusS)} label="focused" /><Fact value={miles.toLocaleString('en-US')} label="miles" /><Fact value={String(m.cities.length)} label={m.cities.length === 1 ? 'city' : 'cities'} /><Fact value={String(m.states)} label={m.states === 1 ? 'state' : 'states'} /></View>
        </View>
      </>)}
      {face(rear, !back, (
        <View style={{ flex: 1, padding: 24, gap: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T as="subheading" tone="onDark">Last 18 weeks</T><T as="small" tone="onDarkMute">{streak} day streak</T></View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {grid.map((week) => <View key={week[0].day} style={{ gap: 4 }}>{week.map((c) => <View key={c.day} style={{ width: cell, height: cell, borderRadius: 3, backgroundColor: c.future ? 'transparent' : SHADE[c.level] }} />)}</View>)}
          </View>
          <View style={{ gap: 12, marginTop: 'auto' }}>
            {total ? parts.map(([tag, n]) => (
              <View key={tag} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T as="small" tone="onDark" numberOfLines={1} style={{ flex: 1 }}>{tag}</T><T as="small" tone="onDarkMute">{Math.round((n / total) * 100)}%</T></View>
                <View style={{ height: 4, borderRadius: 4, backgroundColor: '#333333' }}><View style={{ height: 4, borderRadius: 4, width: `${(n / total) * 100}%`, backgroundColor: color.onDark }} /></View>
              </View>
            )) : <T as="small" tone="onDarkMute">Subjects show up after a tagged drive.</T>}
          </View>
        </View>
      ))}
    </Pressable>
  );
}
