import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { explain, useAuth } from '../lib/auth';
import { AppPicker, authorizeBlocking, blockedSummary, blockingAvailable } from '../lib/blocker';
import { allowAlerts } from '../lib/notify';
import { SITE } from '../lib/site';
import { social } from '../lib/social';
import { setState, useStore } from '../lib/store';
import { Icon } from '../ui/art';
import { Button, Chip, Field, Heading, Link, Row, Screen, Section, T, Toggle } from '../ui/kit';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

export default function Settings() {
  const { me, saveProfile, signOut, deleteAccount } = useAuth();
  const p = useStore((s) => s.pomodoro);
  const set = (patch: Partial<typeof p>) => setState({ pomodoro: { ...p, ...patch } });
  const [bio, setBio] = useState(me?.bio ?? '');
  const [name, setName] = useState(me?.username ?? '');
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [blocked, setBlocked] = useState(blockedSummary);
  const alerts = useStore((s) => s.alerts), haptics = useStore((s) => s.haptics);
  const [quiet, setQuiet] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [people, setPeople] = useState<{ id: string; username: string }[]>([]);
  useEffect(() => { if (me) social.blocks().then(setPeople, () => {}); }, [me]);
  const run = (f: () => Promise<unknown>, done?: string) => { setNote(''); f().then(() => { if (done) setNote(done); }, (e) => setNote(explain(e))); };

  return (
    <Screen>
      <Heading title="Settings" right={<Button small kind="secondary" label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />} />
      {me && (
        <Section title="Profile">
          <Field label="Username" value={name} onChangeText={(t) => setName(t.toLowerCase().replace(/[^a-z0-9_]/g, ''))} autoCapitalize="none" autoCorrect={false} maxLength={20} />
          <Field label={`About you (${bio.length}/160)`} value={bio} onChangeText={setBio} maxLength={160} multiline pill={false} style={{ minHeight: 96, textAlignVertical: 'top' }} placeholder="Pre-med. Driving to the coast one chapter at a time." />
          {note ? <T accessibilityLiveRegion="polite">{note}</T> : null}
          <Button label="Save profile" disabled={name.length < 3 || (name === me.username && bio === me.bio)} onPress={() => run(() => saveProfile(name, bio), 'Saved.')} />
        </Section>
      )}
      <Section title="Timer">
        <Toggle label="Pomodoro breaks" hint="Rest stops between focus rounds" on={p.enabled} onChange={(enabled) => set({ enabled })} last />
        {p.enabled && (
          <>
            <T as="small" tone="body">Focus minutes</T><View style={wrap}>{[15, 25, 30, 45, 50].map((n) => <Chip key={n} label={`${n}`} on={p.focus === n} onPress={() => set({ focus: n })} />)}</View>
            <T as="small" tone="body">Break minutes</T><View style={wrap}>{[3, 5, 10, 15].map((n) => <Chip key={n} label={`${n}`} on={p.rest === n} onPress={() => set({ rest: n })} />)}</View>
            <T as="small" tone="body">Long break, every {p.every} rounds</T><View style={wrap}>{[10, 15, 20, 30].map((n) => <Chip key={n} label={`${n}`} on={p.longRest === n} onPress={() => set({ longRest: n })} />)}</View>
          </>
        )}
      </Section>
      <Section title="Alerts">
        <View>
          <Toggle label="Notifications" hint="When a break starts, ends, or you arrive" on={alerts} onChange={(on) => { setState({ alerts: on }); setQuiet(false); if (on) void allowAlerts().then((ok) => setQuiet(!ok), () => {}); }} />
          <Toggle label="Vibration" on={haptics} onChange={(on) => setState({ haptics: on })} last />
        </View>
        {quiet && <Link label="Notifications are off in iOS Settings. Open Settings" onPress={() => void Linking.openSettings()} />}
      </Section>
      {blockingAvailable && (
        <Section title="Blocked apps" right={<T as="small" tone="body">{blocked}</T>}>
          <T tone="body">These stay locked while you drive and open again at rest stops. Your choices never leave this phone.</T>
          <Button kind="secondary" label="Choose apps" onPress={() => void authorizeBlocking().then((ok) => { if (ok) setPicking(true); else setNote('Allow Screen Time access in iOS Settings to block apps.'); })} />
          {!me && note ? <T>{note}</T> : null}
          {picking && <AppPicker onClose={() => { setPicking(false); setBlocked(blockedSummary()); }} />}
        </Section>
      )}
      {people.length > 0 && (
        <Section title="Blocked people">{people.map((x) => <Row key={x.id}><T style={{ flex: 1 }}>@{x.username}</T><Link label="Unblock" onPress={() => run(async () => { await social.unblock(x.id); setPeople((v) => v.filter((y) => y.id !== x.id)); })} /></Row>)}</Section>
      )}
      <Section title="About">
        <Row label="Privacy policy" onPress={() => void Linking.openURL(`${SITE}/privacy.html`)}><T style={{ flex: 1 }}>Privacy policy</T><Icon name="next" size={16} /></Row>
        <Row label="Get help" onPress={() => void Linking.openURL(`${SITE}/support.html`)}><T style={{ flex: 1 }}>Get help</T><Icon name="next" size={16} /></Row>
        <T as="small" tone="body">Map data © OpenStreetMap contributors, tiles by OpenFreeMap and OpenMapTiles. Terrain from Mapzen tiles on AWS Open Data. Routes by OSRM. City list by GeoNames, CC BY 4.0. State lines by the US Census Bureau.</T>
        <T as="small" tone="body">Version {Constants.expoConfig?.version}</T>
      </Section>
      {me && (
        <Section title="Account">
          <Button kind="secondary" label="Sign out" onPress={() => run(async () => { await signOut(); router.replace('/'); })} />
          {deleting ? (
            <View style={{ gap: 8 }}>
              <T>This erases your account, map and history for good.</T>
              <T as="small" tone="body">To also stop using your Apple Account with Nomad, open iOS Settings, tap your name, then Sign in with Apple.</T>
              <Button label="Delete everything" onPress={() => run(async () => { await deleteAccount(); router.replace('/'); })} />
              <Button kind="secondary" label="Keep my account" onPress={() => setDeleting(false)} />
            </View>
          ) : <Link tone="body" label="Delete account" onPress={() => setDeleting(true)} />}
        </Section>
      )}
    </Screen>
  );
}
