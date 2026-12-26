import * as Location from 'expo-location';
import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { cityLabel, nearestCity, searchCities, type City } from '../core/cities';
import { setState, useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { sync } from '../lib/sync';
import { Button, Field, Link, Row, Screen, T } from '../ui/kit';
import { Camel } from '../ui/art';
import { NomadMap } from '../ui/map/NomadMap';
import { color, radius } from '../ui/theme';

const PAD = { top: 16, bottom: 16, left: 16, right: 16 };

export default function Welcome() {
  const hasHome = useStore((s) => s.home != null);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<City | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const results = useMemo(() => (picked ? [] : searchCities(query, 6)), [query, picked]);
  const focus = useMemo(() => (picked ? { center: picked.at, zoom: 9 } : undefined), [picked]);
  const marks = useMemo(() => (picked ? [{ city: picked, mark: 'taken' as const }] : []), [picked]);

  async function locate() {
    setBusy(true); setNote('');
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) { setNote('Location is off. Type your city instead.'); return; }
      const p = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
      const near = nearestCity([p.coords.longitude, p.coords.latitude]);
      if (near) setPicked(near.city); else setNote('Nomad covers US cities for now. Type one to start from.');
    } catch { setNote('Could not find you. Type your city instead.'); } finally { setBusy(false); }
  }

  if (hasHome) return <Redirect href="/" />;
  return (
    <Screen>
      <View style={{ paddingHorizontal: 24, paddingTop: 40, gap: 12, alignItems: 'center' }}>
        <Camel size={112} solid sun />
        <T as="hero" style={{ textAlign: 'center' }} accessibilityRole="header">{picked ? `Start in ${picked.name}?` : 'Study your way across the map'}</T>
        <T tone="body" style={{ textAlign: 'center' }}>{picked ? 'This is your first city. Every minute you focus drives you a minute down a real road.' : 'Pick a city. Focus. Arrive. Take it.'}</T>
      </View>
      <View style={{ height: 220, marginTop: 24, marginHorizontal: 24, borderRadius: radius.lg, borderWidth: 1, borderColor: color.hairline, overflow: 'hidden' }}><NomadMap cities={marks} focus={focus} interactive={false} padding={PAD} /></View>
      <View style={{ padding: 24, gap: 16 }}>
        {picked ? (
          <>
            <Button label={`Start in ${picked.name}`} onPress={() => { setState({ home: picked.id }); void sync(); }} />
            <Button kind="secondary" label="Pick another city" onPress={() => { setPicked(null); setQuery(''); }} />
          </>
        ) : (
          <>
            <Button label="Use my location" busy={busy} onPress={locate} />
            {note ? <T accessibilityLiveRegion="polite">{note}</T> : null}
            <Field label="Or type your city" placeholder="Canton, MI" value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" />
            {results.map((c) => <Row key={c.id} onPress={() => setPicked(c)} label={cityLabel(c)}><T as="body">{cityLabel(c)}</T></Row>)}
            {query.trim().length > 2 && !results.length && <T tone="body">No US city matches. Check the spelling.</T>}
            {supabase && <Link label="I have an account" onPress={() => router.push('/sign-in?mode=in')} />}
          </>
        )}
      </View>
    </Screen>
  );
}
