import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cityById } from '../core/cities';
import { boundsOf, miles, type LngLat } from '../core/geo';
import { clockText, duration, elapsedSeconds, tick } from '../core/pomodoro';
import { splitAt } from '../core/route';
import { armBlocking, disarmBlocking } from '../lib/blocker';
import { feel } from '../lib/feel';
import { cancelAlerts, scheduleAlerts } from '../lib/notify';
import { finishDrive, getState, togglePause, useStore } from '../lib/store';
import { sync } from '../lib/sync';
import { useNow } from '../ui/hooks';
import { Button, Sheet, T } from '../ui/kit';
import { NomadMap } from '../ui/map/NomadMap';
import { color } from '../ui/theme';

export default function Drive() {
  const ready = useStore((s) => !!s.active && s.trips.some((t) => t.id === s.active?.tripId));
  const leaving = useRef(false); // finishing clears the drive just before we navigate to the ticket
  if (!ready) return leaving.current ? null : <Redirect href="/" />;
  return <Dashboard onLeave={() => { leaving.current = true; }} />;
}

/** Glides between the once-a-tick updates, so the bar never jumps. */
function Fill({ to }: { to: number }) {
  const at = useSharedValue(to);
  useEffect(() => { at.value = withTiming(to, { duration: 600, easing: Easing.linear }); }, [to]);
  const style = useAnimatedStyle(() => ({ width: `${at.value * 100}%` }));
  return <Animated.View style={[{ height: 8, borderRadius: 8, backgroundColor: color.gold }, style]} />;
}

function Dashboard({ onLeave }: { onLeave(): void }) {
  useKeepAwake();
  const inset = useSafeAreaInsets();
  const active = useStore((s) => s.active)!;
  const trip = useStore((s) => s.trips.find((t) => t.id === s.active?.tripId))!;
  const now = useNow(500);
  const [follow, setFollow] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const ended = useRef(false);

  const elapsed = elapsedSeconds(active.clock, now);
  const t = tick(active.phases, elapsed);
  const paused = active.clock.pausedAt != null;
  const driven = Math.min(trip.seconds, trip.drivenS + t.focused);
  const goal = cityById(trip.to)!, start = cityById(trip.from)!;
  // The map takes one step a second and glides between steps; the clock text updates every tick.
  const step = Math.floor(driven);
  const there = driven >= trip.seconds;
  const view = useMemo(() => {
    const s = splitAt(trip.path, driven);
    return { at: s.at, meters: s.meters, routes: [{ kind: 'ahead' as const, path: s.ahead }, { kind: 'driven' as const, path: s.driven }] };
  }, [trip, step]);
  const cities = useMemo(() => [{ city: start, mark: 'taken' as const }, { city: goal, mark: there ? 'taken' as const : 'target' as const }], [start, goal, there]);
  const whole = useMemo(() => ({ bounds: boundsOf(trip.path.map(([x, y]): LngLat => [x, y]), 0.05) }), [trip]);
  const focus = follow ? { center: view.at, zoom: 12 } : whole;
  const [sheet, setSheet] = useState(320);
  const padding = useMemo(() => ({ top: inset.top + 64, bottom: sheet + 32, left: 40, right: 40 }), [sheet, inset.top]);

  // (Re)arm alerts and app blocking whenever the drive starts, pauses or resumes.
  useEffect(() => {
    if (paused) { void cancelAlerts(); disarmBlocking(); return; }
    const at = elapsedSeconds(active.clock, Date.now());
    void scheduleAlerts(active.phases, at, goal.name).catch(() => {});
    void armBlocking(active.phases, at).catch(() => {});
  }, [paused, active.clock]);
  useEffect(() => { if (t.index > 0 && AppState.currentState === 'active') feel('success'); }, [t.index]);

  function end() {
    if (ended.current) return;
    ended.current = true;
    onLeave();
    void cancelAlerts(); disarmBlocking();
    const out = finishDrive();
    void sync();
    if (out?.session) router.replace({ pathname: '/arrival', params: { id: out.session.id, arrived: out.arrived ? '1' : '' } });
    else router.replace('/');
  }
  useEffect(() => { if (t.done && getState().active) end(); }, [t.done]);

  const fraction = driven / trip.seconds;
  const resting = t.phase.kind === 'rest';
  const rounds = active.phases.filter((p) => p.kind === 'focus').length;
  const round = active.phases.slice(0, t.index + 1).filter((p) => p.kind === 'focus').length;
  const status = paused ? 'Paused' : resting ? 'Rest stop' : there ? `You made it to ${goal.name}` : `Driving to ${goal.name}`;

  return (
    <View style={{ flex: 1, backgroundColor: color.canvas }}>
      <NomadMap cities={cities} routes={view.routes} car={view.at} focus={focus} moveMs={follow ? 1000 : 700} padding={padding} />
      <View style={{ position: 'absolute', top: inset.top + 12, right: 24 }}><Button kind="secondary" small label={follow ? 'Whole route' : 'Follow'} onPress={() => setFollow(!follow)} /></View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} onLayout={(e) => setSheet(Math.round(e.nativeEvent.layout.height))}>
        <Sheet bottom={inset.bottom}>
          <View style={{ alignItems: 'center' }}>
            <T as="strong">{status}</T>
            <T as="clock" accessibilityRole="timer">{clockText(t.remaining)}</T>
            <T as="small" tone="body">{[rounds > 1 && `Round ${round} of ${rounds}`, ...active.tags].filter(Boolean).join(', ') || 'Focus'}</T>
          </View>
          <View accessible accessibilityLabel={`${Math.round(fraction * 100)} percent of the way to ${goal.name}`} style={{ gap: 8 }}>
            <View style={{ height: 8, borderRadius: 8, backgroundColor: '#f0f0f0', overflow: 'hidden' }}><Fill to={fraction} /></View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T as="caption" tone="body">{miles(view.meters).toFixed(1)} of {miles(trip.meters).toFixed(1)} mi</T>
              <T as="caption" tone="body">{there ? 'arrived' : `${duration(trip.seconds - driven)} of road left`}</T>
            </View>
          </View>
          {confirm ? (
            <Animated.View key="confirm" entering={FadeIn.duration(180)} style={{ gap: 12 }}>
              <T as="small" tone="charcoal" style={{ textAlign: 'center' }}>{t.focused < 60 ? 'Under a minute is not saved. End anyway?' : `Your ${duration(t.focused)} and your spot on the road are saved.`}</T>
              <View style={{ flexDirection: 'row', gap: 12 }}><Button style={{ flex: 1 }} label="Keep going" onPress={() => setConfirm(false)} /><Button style={{ flex: 1 }} kind="secondary" label="End drive" onPress={end} /></View>
            </Animated.View>
          ) : (
            <Animated.View key="controls" entering={FadeIn.duration(180)} style={{ flexDirection: 'row', gap: 12 }}><Button style={{ flex: 1 }} label={paused ? 'Resume' : 'Pause'} onPress={togglePause} /><Button style={{ flex: 1 }} kind="secondary" label="End" onPress={() => setConfirm(true)} /></Animated.View>
          )}
        </Sheet>
      </View>
    </View>
  );
}
