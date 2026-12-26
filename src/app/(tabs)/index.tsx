import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cityById, cityLabel, searchCities, type City } from '../../core/cities';
import { bearing, boundsOf, compass, haversine, miles, type LngLat } from '../../core/geo';
import { duration, planPhases } from '../../core/pomodoro';
import { estimateSeconds, reachable, suggest } from '../../core/reach';
import { splitAt, type Route } from '../../core/route';
import { getRoute } from '../../lib/routing';
import { setState, startDrive, unlockedIds, useStore } from '../../lib/store';
import { Icon } from '../../ui/art';
import { Button, Chip, Field, Pills, Row, Sheet, T } from '../../ui/kit';
import { NomadMap } from '../../ui/map/NomadMap';
import type { MapCity, MapRoute } from '../../ui/map/style';
import { color, MAX_WIDTH, radius } from '../../ui/theme';

const MINUTES = [15, 25, 30, 45, 60, 90, 120, 180];
type Panel = 'map' | 'search' | 'from';

export default function Plan() {
  const inset = useSafeAreaInsets();
  const { to } = useLocalSearchParams<{ to?: string }>();
  const home = useStore((s) => s.home);
  const trips = useStore((s) => s.trips);
  const minutes = useStore((s) => s.minutes);
  const pomodoro = useStore((s) => s.pomodoro);
  const known = useStore((s) => s.tags);

  const unlocked = useMemo(() => unlockedIds({ home, trips }), [home, trips]);
  const latest = useMemo(() => trips.filter((t) => t.arrivedAt).sort((a, b) => b.arrivedAt!.localeCompare(a.arrivedAt!))[0]?.to, [trips]);
  const parked = useMemo(() => trips.filter((t) => !t.arrivedAt).reverse(), [trips]);

  const [panel, setPanel] = useState<Panel>('map');
  const [fromPick, setFrom] = useState<number | null>(null);
  const [target, setTarget] = useState<City | null>(null);
  const [resume, setResume] = useState<string | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState<string | null>(null);
  const [sheet, setSheet] = useState(300);

  const from = cityById(fromPick ?? latest ?? home)!;
  const budget = minutes * 60;
  const reach = useMemo(() => reachable(from, budget), [from, budget]);
  const picks = useMemo(() => suggest(reach, budget, unlocked, 8), [reach, budget, unlocked]);
  const resumed = parked.find((t) => t.id === resume);
  const goal = resumed ? cityById(resumed.to)! : target;

  useEffect(() => { const c = to ? cityById(Number(to)) : undefined; if (c) { pick(c); router.setParams({ to: undefined }); } }, [to]);
  useEffect(() => {
    setRoute(null);
    if (!target) return;
    let live = true;
    void getRoute(from, target).then((r) => { if (live) setRoute(r); });
    return () => { live = false; };
  }, [from, target]);

  const cities = useMemo<MapCity[]>(() => {
    const out = new Map<number, MapCity>();
    if (!goal) for (const r of reach) out.set(r.city.id, { city: r.city, mark: 'open' });
    for (const id of unlocked) { const city = cityById(id); if (city) out.set(id, { city, mark: 'taken' }); }
    if (goal) out.set(goal.id, { city: goal, mark: 'target' });
    return [...out.values()];
  }, [reach, unlocked, goal]);
  const done = useMemo(() => trips.filter((t) => t.arrivedAt).map((t): MapRoute => ({ kind: 'done', path: t.path.map(([x, y]) => [x, y]) })), [trips]);
  const at = useMemo(() => (resumed ? splitAt(resumed.path, resumed.drivenS) : null), [resumed]);
  const routes = useMemo<MapRoute[]>(() => (at ? [...done, { kind: 'driven', path: at.driven }, { kind: 'ahead', path: at.ahead }]
    : route ? [...done, { kind: 'ahead', path: route.path.map(([x, y]) => [x, y]) }] : done), [done, at, route]);
  const focus = useMemo(() => {
    const pts: LngLat[] = resumed ? resumed.path.map(([x, y]) => [x, y]) : route ? route.path.map(([x, y]) => [x, y]) : target ? [from.at, target.at] : [from.at, ...picks.map((p) => p.city.at)];
    return { bounds: boundsOf(pts, 0.1) };
  }, [resumed, route, target, from, picks]);
  const padding = useMemo(() => ({ top: inset.top + 88, bottom: sheet + 32, left: 48, right: 48 }), [sheet, inset.top]);

  function pick(c: City) { setResume(null); setTarget(c); setQuery(''); setPanel('map'); }
  const clear = () => { setTarget(null); setResume(null); };
  const toggleTag = (t: string) => setTags((v) => (v.includes(t) ? v.filter((x) => x !== t) : v.length < 3 ? [...v, t] : v));
  const addTag = () => {
    const t = (newTag ?? '').trim().toLowerCase().slice(0, 24);
    if (t) { if (!known.includes(t)) setState({ tags: [t, ...known] }); if (!tags.includes(t)) toggleTag(t); }
    setNewTag(null);
  };

  const left = resumed ? resumed.seconds - resumed.drivenS : route?.seconds ?? 0;
  const drives = Math.ceil(left / budget);
  const breaks = planPhases(minutes, pomodoro).filter((p) => p.kind === 'rest').length;

  if (panel !== 'map') {
    const list: { city: City; seconds: number }[] = panel === 'from'
      ? [...unlocked].map(cityById).filter((c) => !!c).map((city) => ({ city, seconds: 0 }))
      : query.trim().length > 1 ? searchCities(query, 40).filter((c) => c.id !== from.id).map((city) => ({ city, seconds: estimateSeconds(haversine(from.at, city.at)) })) : reach;
    return (
      <Animated.View entering={FadeIn.duration(150)} style={{ flex: 1, backgroundColor: color.canvas, paddingTop: inset.top + 12, paddingHorizontal: 24, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to map" hitSlop={12} onPress={() => { setPanel('map'); setQuery(''); }}><Icon name="back" /></Pressable>
          {panel === 'search' ? <View style={{ flex: 1 }}><Field label="Search any US city" hideLabel placeholder="Search any US city" value={query} onChangeText={setQuery} autoFocus autoCorrect={false} returnKeyType="search" /></View> : <T as="heading">Start from</T>}
        </View>
        <FlatList data={list} keyExtractor={(r) => String(r.city.id)} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={16}
          ListHeaderComponent={<T as="small" tone="body" style={{ paddingTop: 24, paddingBottom: 8 }}>{panel === 'from' ? 'Any city you have taken can be your next start.' : query.trim().length > 1 ? 'Long drives carry over between sessions.' : `${reach.length} cities within ${duration(budget)} of ${from.name}`}</T>}
          ListEmptyComponent={<T tone="body" style={{ paddingVertical: 24 }}>{query ? 'No US city matches. Check the spelling.' : 'Nothing is that close. Pick more time, or search for a longer drive.'}</T>}
          renderItem={({ item: { city, seconds } }) => (
            <Row label={cityLabel(city)} onPress={() => { if (panel === 'from') { setFrom(city.id); clear(); setPanel('map'); } else pick(city); }}>
              <View style={{ flex: 1 }}><T as="strong">{city.name}</T><T as="small" tone="body">{city.state}{panel === 'search' ? `, ${compass(bearing(from.at, city.at))} of ${from.name}` : ''}</T></View>
              {panel === 'search' ? <T as="small" tone="body">{duration(seconds)}</T> : city.id === from.id ? <T as="small" tone="body">current</T> : null}
            </Row>
          )} />
      </Animated.View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.canvas }}>
      <NomadMap cities={cities} routes={routes} car={at?.at ?? null} focus={focus} padding={padding} onCity={(id) => { const c = cityById(id); if (c && c.id !== from.id) pick(c); }} />
      <Pressable accessibilityRole="search" accessibilityLabel="Search cities" onPress={() => setPanel('search')}
        style={{ position: 'absolute', top: inset.top + 12, left: 24, right: 24, height: 48, borderRadius: radius.full, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.canvas, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 }}>
        <Icon name="search" size={20} /><T tone="body">Search any US city</T>
      </Pressable>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} onLayout={(e) => setSheet(Math.round(e.nativeEvent.layout.height))}>
        <Sheet bottom={0}>
          {!goal ? (
            <Animated.View key="where" entering={FadeIn.duration(200)} style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T as="heading" accessibilityRole="header">Where to?</T>
                <Button kind="secondary" small label={`From ${from.name}`} onPress={() => setPanel('from')} style={{ maxWidth: 200 }} />
              </View>
              <Pills>{MINUTES.map((m) => <Chip key={m} label={duration(m * 60)} on={m === minutes} onPress={() => setState({ minutes: m })} />)}</Pills>
              <View>
                {parked.slice(0, 1).map((t) => (
                  <Row key={t.id} label={`Resume drive to ${cityById(t.to)?.name}`} onPress={() => { setTarget(null); setResume(t.id); }}>
                    <View style={{ flex: 1 }}><T as="strong">{cityById(t.to)?.name}</T><T as="small" tone="body">Parked. {duration(t.seconds - t.drivenS)} to go</T></View>
                    <T as="smallStrong">Resume</T>
                  </Row>
                ))}
                {picks.slice(0, parked.length ? 2 : 3).map((p) => (
                  <Row key={p.city.id} label={`${cityLabel(p.city)}, about ${duration(p.seconds)}`} onPress={() => pick(p.city)}>
                    {unlocked.has(p.city.id) && <View style={{ width: 10, height: 10, borderRadius: 10, backgroundColor: color.gold, borderWidth: 1.5, borderColor: color.ink }} />}
                    <T as="strong" style={{ flex: 1 }} numberOfLines={1}>{p.city.name}</T>
                    <T as="small" tone="body">{Math.round(miles(p.meters))} mi {compass(p.bearing)}</T>
                    <T as="small" style={{ width: 56, textAlign: 'right' }}>{duration(p.seconds)}</T>
                  </Row>
                ))}
                <Row last label="See every city in range" onPress={() => setPanel('search')}><T as="small" tone="body" style={{ flex: 1 }}>{picks.length ? `See all ${reach.length} cities in range` : 'Nothing that close. Search for a longer drive'}</T><Icon name="next" size={16} tint={color.body} /></Row>
              </View>
            </Animated.View>
          ) : (
            <Animated.View key="ready" entering={FadeIn.duration(200)} style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
                <View style={{ flex: 1 }}>
                  <T as="title" numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{goal.name}</T>
                  <T as="small" tone="body">{resumed ? `${duration(left)} of road left` : route ? `${miles(route.meters).toFixed(1)} miles, ${duration(route.seconds)} drive${route.estimated ? ' (estimate)' : ''}` : 'Finding the road...'}</T>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={clear} style={{ width: 32, height: 32, borderRadius: 32, backgroundColor: '#f5f5f5', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={16} /></Pressable>
              </View>
              <View style={{ gap: 8 }}>
                <T as="smallStrong">Study for</T>
                <Pills>{MINUTES.map((m) => <Chip key={m} label={duration(m * 60)} on={m === minutes} onPress={() => setState({ minutes: m })} />)}</Pills>
              </View>
              <View style={{ gap: 8 }}>
                <T as="smallStrong">Subjects {tags.length > 1 ? <T as="small" tone="body">{duration(budget / tags.length)} each</T> : <T as="small" tone="body">up to 3</T>}</T>
                {newTag === null
                  ? <Pills><Chip label="+ New" onPress={() => setNewTag('')} />{known.map((t) => <Chip key={t} label={t} on={tags.includes(t)} disabled={!tags.includes(t) && tags.length === 3} onPress={() => toggleTag(t)} />)}</Pills>
                  : <Field label="New subject" hideLabel placeholder="linear algebra" value={newTag} onChangeText={setNewTag} onSubmitEditing={addTag} onBlur={addTag} maxLength={24} autoCapitalize="none" autoFocus returnKeyType="done" style={{ minHeight: 36, paddingVertical: 6 }} />}
              </View>
              <Button label={`Drive to ${goal.name}`} busy={!resumed && !route}
                onPress={() => startDrive(resumed ? { resume: resumed.id } : { from: from.id, to: target!.id, route: route! }, minutes, tags)} />
              <T as="caption" tone="body" style={{ textAlign: 'center' }}>{!left ? ' ' : drives > 1 ? `About ${drives} sessions. Your spot is saved.` : 'You arrive this session.'}{breaks ? ` ${breaks} rest stop${breaks > 1 ? 's' : ''}.` : ''}</T>
            </Animated.View>
          )}
        </Sheet>
      </View>
    </View>
  );
}
