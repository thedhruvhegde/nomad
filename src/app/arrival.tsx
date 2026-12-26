import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, type ComponentRef } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';
import { cityById, cityLabel } from '../core/cities';
import { miles } from '../core/geo';
import { duration } from '../core/pomodoro';
import { feel } from '../lib/feel';
import { useStore } from '../lib/store';
import { Camel } from '../ui/art';
import { Button, Screen, T, TerminalCard } from '../ui/kit';
import { RouteGlyph } from '../ui/RouteGlyph';
import { color } from '../ui/theme';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-');

export default function Arrival() {
  const { id, arrived } = useLocalSearchParams<{ id: string; arrived?: string }>();
  const session = useStore((s) => s.sessions.find((x) => x.id === id));
  const trip = useStore((s) => s.trips.find((t) => t.id === session?.tripId));
  const card = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => { if (arrived === '1') feel('success'); }, [arrived]);
  const done = () => router.replace('/');
  if (!session || !trip) return <Screen><View style={{ padding: 24, gap: 24 }}><T>That drive is not on this device.</T><Button label="Back" onPress={done} /></View></Screen>;
  const goal = cityById(trip.to)!, from = cityById(trip.from)!;
  const won = arrived === '1';
  const share = async () => {
    const uri = await captureRef(card, { format: 'png', quality: 1, width: 1080 });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Nomad: ${goal.name}` });
  };
  const line = (k: string, v: string) => <View key={k} style={{ flexDirection: 'row', gap: 12 }}><T as="code" tone="body" style={{ width: 72 }}>{k}</T><T as="code" style={{ flex: 1 }}>{v}</T></View>;
  return (
    <Screen>
      <View ref={card} collapsable={false} style={{ backgroundColor: color.canvas, padding: 24, paddingTop: 32, gap: 24 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Animated.View entering={ZoomIn.springify().damping(12)}><Camel size={96} solid sun={won} /></Animated.View>
          <T as="hero" style={{ textAlign: 'center' }} accessibilityRole="header">{won ? goal.name : `${Math.round((trip.drivenS / trip.seconds) * 100)}% there`}</T>
          <T tone="body" style={{ textAlign: 'center' }}>{won ? 'City taken. It is gold on your map now.' : `Parked on the road to ${goal.name}.`}</T>
        </View>
        <Animated.View entering={FadeInDown.delay(120).duration(380)}><TerminalCard>
          <T as="code">$ nomad drive {slug(goal.name)}</T>
          <View style={{ alignItems: 'center' }}><RouteGlyph path={trip.path} width={280} height={160} arrived={trip.arrivedAt != null} /></View>
          <View style={{ gap: 4 }}>
            {line('from', cityLabel(from))}{line('to', cityLabel(goal))}{line('focused', duration(session.focusS))}{line('covered', `${miles(session.meters).toFixed(1)} mi`)}
            {session.tags.length > 0 && line('studied', session.tags.join(', '))}
          </View>
        </TerminalCard></Animated.View>
      </View>
      <Animated.View entering={FadeIn.delay(300).duration(300)} style={{ paddingHorizontal: 24, gap: 12 }}>
        <Button label="Done" onPress={done} />
        {Platform.OS !== 'web' && <Button kind="secondary" label="Share this drive" onPress={() => void share().catch(() => {})} />}
      </Animated.View>
    </Screen>
  );
}
