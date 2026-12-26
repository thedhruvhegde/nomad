import { useMemo } from 'react';
import { View } from 'react-native';
import { cityById } from '../core/cities';
import { boundsOf, miles, type LngLat } from '../core/geo';
import { duration } from '../core/pomodoro';
import type { PathPoint } from '../core/route';
import { byDay, byHour, byTag, streaks, weekday, weekTotals, type StudySession } from '../core/stats';
import { Contributions, HourStrip, SubjectPie, WeekBars } from './charts';
import { useToday } from './hooks';
import { Section, T } from './kit';
import { NomadMap } from './map/NomadMap';
import { ProfileCard } from './ProfileCard';
import { color, radius } from './theme';

export interface Arrival { id: string; from: number; to: number; path: PathPoint[] }
export function mapOf(home: number | null | undefined, arrivals: Arrival[]) {
  const ids = [...new Set([...(home != null ? [home] : []), ...arrivals.map((t) => t.to)])];
  const cities = ids.map(cityById).filter((c) => !!c).map((city) => ({ city, mark: 'taken' as const }));
  const routes = arrivals.map((t) => ({ kind: 'done' as const, path: t.path.map(([x, y]): LngLat => [x, y]) }));
  const bounds = boundsOf([...cities.map((c) => c.city.at), ...routes.flatMap((r) => r.path)], 0.6);
  return { cities, routes, bounds, states: new Set(cities.map((c) => c.city.state)).size };
}
const PAD = { top: 48, bottom: 56, left: 48, right: 48 };

/** The same view for you and for friends, so profiles compare like for like. */
export function ProfileStats({ name, bio, sessions, home, arrivals, mine }: { name: string; bio: string; sessions: StudySession[]; home: number | null | undefined; arrivals: Arrival[]; mine?: boolean }) {
  const today = useToday();
  const s = useMemo(() => {
    const days = byDay(sessions);
    return { days, focus: sessions.reduce((n, x) => n + x.focusS, 0), meters: sessions.reduce((n, x) => n + x.meters, 0), tags: byTag(sessions), hours: byHour(sessions), streak: streaks(days, today), week: weekTotals(days, today) };
  }, [sessions, today]);
  const m = useMemo(() => mapOf(home, arrivals), [home, arrivals]);
  const focus = useMemo(() => ({ bounds: m.bounds }), [m.bounds]);
  const change = s.week.lastWeek ? Math.round((s.week.thisWeek / s.week.lastWeek - 1) * 100) : null;
  return (
    <>
      <View style={{ paddingHorizontal: 24 }}><ProfileCard name={name} bio={bio} m={m} focusS={s.focus} miles={Math.round(miles(s.meters))} streak={s.streak.current} days={s.days} tags={s.tags} today={today} /></View>
      <Section title="Study calendar" right={<T as="small" tone="body">best streak {s.streak.best}</T>}><Contributions days={s.days} today={today} /></Section>
      <Section title="This week" right={<T as="small" tone="body">{duration(s.week.thisWeek)}{change == null ? '' : `, ${change >= 0 ? 'up' : 'down'} ${Math.abs(change)}%`}</T>}><WeekBars days={s.week.daily} todayIndex={weekday(today)} /></Section>
      <Section title="Subjects"><SubjectPie tags={s.tags} /></Section>
      {mine && s.focus > 0 && <Section title="Best hours"><HourStrip hours={s.hours} /></Section>}
      {!mine && (
        <Section title="Explore the map" right={<T as="small" tone="body">{m.cities.length} cities</T>}>
          <View style={{ height: 400, borderRadius: radius.lg, borderWidth: 1, borderColor: color.hairline, overflow: 'hidden' }}><NomadMap cities={m.cities} routes={m.routes} focus={focus} padding={PAD} /></View>
        </Section>
      )}
    </>
  );
}
