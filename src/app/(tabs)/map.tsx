import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cityById, cityLabel } from '../../core/cities';
import { splitAt } from '../../core/route';
import { useStore } from '../../lib/store';
import { Button, Chip, Pills, Sheet, T } from '../../ui/kit';
import { NomadMap } from '../../ui/map/NomadMap';
import { USA, type MapRoute } from '../../ui/map/style';
import { mapOf } from '../../ui/ProfileView';
import { color } from '../../ui/theme';

export default function Explore() {
  const inset = useSafeAreaInsets();
  const home = useStore((s) => s.home);
  const trips = useStore((s) => s.trips);
  const [at, setAt] = useState<number | 'mine' | 'usa'>('mine');
  const [sheet, setSheet] = useState(150);
  const m = useMemo(() => {
    const base = mapOf(home, trips.filter((t) => t.arrivedAt));
    const parked = trips.filter((t) => !t.arrivedAt).flatMap((t): MapRoute[] => { const s = splitAt(t.path, t.drivenS); return [{ kind: 'ahead', path: s.ahead }, { kind: 'driven', path: s.driven }]; });
    return { ...base, routes: [...base.routes, ...parked] };
  }, [home, trips]);
  const picked = typeof at === 'number' ? cityById(at) : undefined;
  const taken = picked && m.cities.some((c) => c.city.id === picked.id);
  const via = picked && trips.find((t) => t.to === picked.id && t.arrivedAt);
  const cities = useMemo(() => (picked && !taken ? [...m.cities, { city: picked, mark: 'target' as const }] : m.cities), [m, picked, taken]);
  const focus = useMemo(() => (picked ? { center: picked.at, zoom: 10 } : { bounds: at === 'usa' ? USA : m.bounds }), [picked, at, m.bounds]);
  const padding = useMemo(() => ({ top: inset.top + 48, bottom: sheet + 32, left: 40, right: 40 }), [sheet, inset.top]);
  const note = !picked ? `${m.states} of 50 states. Tap any city to see it.` : !taken ? 'Not taken yet.' : via ? `Taken ${new Date(via.arrivedAt!).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.` : 'Where you started.';
  return (
    <View style={{ flex: 1, backgroundColor: color.canvas }}>
      <NomadMap cities={cities} routes={m.routes} focus={focus} onCity={setAt} padding={padding} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} onLayout={(e) => setSheet(Math.round(e.nativeEvent.layout.height))}>
        <Sheet bottom={0}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ flex: 1 }}><T as="heading" numberOfLines={1}>{picked ? cityLabel(picked) : `${m.cities.length} ${m.cities.length === 1 ? 'city' : 'cities'}`}</T><T as="small" tone="body">{note}</T></View>
            {picked && !taken && <Button small label="Drive there" onPress={() => { setAt('mine'); router.navigate({ pathname: '/', params: { to: String(picked.id) } }); }} />}
          </View>
          <Pills>
            <Chip label="All mine" on={at === 'mine'} onPress={() => setAt('mine')} /><Chip label="USA" on={at === 'usa'} onPress={() => setAt('usa')} />
            {m.cities.map(({ city }) => <Chip key={city.id} label={city.name} on={at === city.id} onPress={() => setAt(city.id)} />)}
          </Pills>
        </Sheet>
      </View>
    </View>
  );
}
