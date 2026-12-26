import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { duration } from '../core/pomodoro';
import { contributionGrid, slices } from '../core/stats';
import { T } from './kit';
import { color } from './theme';

const LEVELS = ['#f0f0f0', '#c9c9c9', '#8f8f8f', '#525252', '#000000'];
const CELL = 12, GAP = 3, STEP = CELL + GAP;
const pretty = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function Contributions({ days, today }: { days: Record<string, number>; today: string }) {
  const grid = useMemo(() => contributionGrid(days, today), [days, today]);
  const [picked, setPicked] = useState(today);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 0); return () => clearTimeout(t); }, [grid]);
  const months = grid.map((w, i) => {
    const m = w[0].day.slice(5, 7);
    return i > 0 && grid[i - 1][0].day.slice(5, 7) !== m && i < grid.length - 2 ? new Date(`${w[0].day}T12:00:00`).toLocaleDateString('en-US', { month: 'short' }) : '';
  });
  const width = grid.length * STEP, height = 7 * STEP;
  const active = Object.values(days).filter(Boolean).length;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ paddingTop: 20 }}>
          {['Mon', '', 'Wed', '', 'Fri', '', ''].map((d, i) => <View key={i} style={{ height: STEP, justifyContent: 'center' }}>{d ? <T as="caption" tone="body" maxFontSizeMultiplier={1}>{d}</T> : null}</View>)}
        </View>
        <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={{ height: 20 }}>
              {months.map((m, i) => (m ? <T key={i} as="caption" tone="body" maxFontSizeMultiplier={1} style={{ position: 'absolute', left: i * STEP }}>{m}</T> : null))}
            </View>
            <Pressable accessible accessibilityLabel={`Study calendar. ${active} active days in the last year.`}
              onPress={(e) => {
                const { locationX: x, locationY: y } = e.nativeEvent;
                const c = grid[Math.floor(x / STEP)]?.[Math.floor(y / STEP)];
                if (c && !c.future) setPicked(c.day);
              }}>
              <Svg width={width} height={height} pointerEvents="none">
                {grid.flatMap((w, x) => w.map((c, y) => c.future ? null : (
                  <Rect key={c.day} x={x * STEP + 1} y={y * STEP + 1} width={CELL} height={CELL} rx={3} fill={LEVELS[c.level]} stroke={c.day === picked ? '#000000' : 'none'} strokeWidth={c.day === picked ? 1.5 : 0} />
                )))}
              </Svg>
            </Pressable>
          </View>
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <T as="caption">{pretty(picked)}: {days[picked] ? duration(days[picked]) : 'no study'}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <T as="caption" tone="body">0 </T>
          {LEVELS.map((c) => <View key={c} style={{ width: CELL, height: CELL, borderRadius: 3, backgroundColor: c }} />)}
          <T as="caption" tone="body"> 2h+</T>
        </View>
      </View>
    </View>
  );
}

/** Darkest is biggest, in the same order as the list beside it. */
const FILLS = ['#000000', '#404040', '#6e6e6e', '#9a9a9a', '#c2c2c2', '#e2e2e2'];
function wedge(a0: number, a1: number, r: number): string {
  const p = (a: number) => `${r + r * Math.sin(a)} ${r - r * Math.cos(a)}`;
  if (a1 - a0 > Math.PI * 2 - 1e-6) return `M${r} 0 A${r} ${r} 0 1 1 ${r} ${2 * r} A${r} ${r} 0 1 1 ${r} 0 Z`;
  return `M${r} ${r} L${p(a0)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`;
}
export function SubjectPie({ tags }: { tags: [string, number][] }) {
  const parts = slices(tags);
  const total = parts.reduce((s, [, n]) => s + n, 0);
  if (!total) return <T as="small" tone="body">Finish a drive with a tag to see your split.</T>;
  const r = 64;
  let a = 0;
  return (
    <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
      <Svg width={r * 2 + 2} height={r * 2 + 2} viewBox={`-1 -1 ${r * 2 + 2} ${r * 2 + 2}`} accessibilityLabel={`Study time by subject: ${parts.map(([t, n]) => `${t} ${Math.round((n / total) * 100)}%`).join(', ')}`}>
        {parts.map(([t, n], i) => { const a0 = a; a += (n / total) * Math.PI * 2; return <Path key={t} d={wedge(a0, a, r)} fill={FILLS[i]} stroke={color.canvas} strokeWidth={parts.length > 1 ? 2 : 0} />; })}
      </Svg>
      <View style={{ flex: 1, gap: 4 }}>
        {parts.map(([t, n], i) => (
          <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Svg width={12} height={12}><Rect x={0.5} y={0.5} width={11} height={11} rx={5.5} fill={FILLS[i]} /></Svg>
            <T as="caption" numberOfLines={1} style={{ flex: 1 }}>{t}</T>
            <T as="caption" tone="body">{duration(n)}</T>
            <T as="caption" style={{ width: 32, textAlign: 'right' }}>{Math.round((n / total) * 100)}%</T>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Seven bars, Monday to Sunday. */
export function WeekBars({ days, todayIndex }: { days: number[]; todayIndex: number }) {
  const max = Math.max(...days, 1800);
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {days.map((d, i) => (
        <View key={i} accessible accessibilityLabel={`${'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ')[i]}, ${duration(d)}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <View style={{ height: 96, justifyContent: 'flex-end', alignItems: 'center', width: '100%', borderBottomWidth: 1, borderColor: color.hairline }}>
            {d > 0 && <T as="caption" tone="body" maxFontSizeMultiplier={1}>{d < 3600 ? duration(d) : `${+(d / 3600).toFixed(1)}h`}</T>}
            <View style={{ height: Math.max(d ? 2 : 0, (d / max) * 72), width: 20, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color.ink }} />
          </View>
          <T as="caption" tone={i === todayIndex ? 'ink' : 'body'}>{'MTWTFSS'[i]}</T>
        </View>
      ))}
    </View>
  );
}

export function HourStrip({ hours }: { hours: number[] }) {
  const max = Math.max(...hours);
  if (!max) return null;
  return (
    <View accessible accessibilityLabel={`Most focused around ${hours.indexOf(max)}:00`} style={{ gap: 4 }}>
      <Svg width="100%" height={48} viewBox="0 0 240 48" preserveAspectRatio="none">
        {hours.map((h, i) => <Rect key={i} x={i * 10 + 1} y={47 - (h / max) * 46} width={7} rx={1.5} height={(h / max) * 46} fill={h === max ? '#000000' : '#c9c9c9'} />)}
        <Line x1={0} x2={240} y1={47.5} y2={47.5} stroke="#e5e5e5" strokeWidth={1} />
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {['12am', '6am', '12pm', '6pm', '12am'].map((l, i) => <T key={i} as="caption" tone="body">{l}</T>)}
      </View>
    </View>
  );
}
export const Swatch = ({ level }: { level: number }) => <View style={{ width: CELL, height: CELL, borderRadius: 3, backgroundColor: LEVELS[level] }} />;
