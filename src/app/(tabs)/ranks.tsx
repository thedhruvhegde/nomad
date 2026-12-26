import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { miles } from '../../core/geo';
import { duration } from '../../core/pomodoro';
import { addDays, level, weekStart } from '../../core/stats';
import { explain, useAuth } from '../../lib/auth';
import { social, type Person, type Rank } from '../../lib/social';
import { supabase } from '../../lib/supabase';
import { sync } from '../../lib/sync';
import { Swatch } from '../../ui/charts';
import { useToday } from '../../ui/hooks';
import { Camel } from '../../ui/art';
import { Avatar, Button, Chip, Field, Heading, Link, Loading, Row, Screen, Section, T } from '../../ui/kit';
import { SITE } from '../../lib/site';

const ACTION = { none: 'Add', received: 'Accept', sent: 'Cancel', friends: '' } as const;

export default function Ranks() {
  const { me } = useAuth();
  const today = useToday();
  const [back, setBack] = useState(0);
  const from = addDays(weekStart(today), -7 * back);
  const [ranks, setRanks] = useState<Rank[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Person[] | null>(null);
  const [error, setError] = useState('');
  const uid = me?.username ? me.id : null;

  const load = useCallback(async () => {
    if (!uid) return;
    setError('');
    try {
      await sync();
      const [r, p] = await Promise.all([social.leaderboard(from), social.friends()]);
      setRanks(r); setPeople(p);
    } catch (e) { setError(explain(e)); }
  }, [uid, from]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  useEffect(() => {
    if (query.trim().replace('@', '').length < 2) { setFound(null); return; }
    let live = true;
    const id = setTimeout(() => { social.search(query).then((r) => { if (live) setFound(r); }, (e) => { if (live) setError(explain(e)); }); }, 300);
    return () => { live = false; clearTimeout(id); };
  }, [query]);

  async function act(p: Person) {
    try {
      const relation = p.relation === 'sent' ? (await social.remove(p.id), 'none' as const) : await social.add(p.id);
      setFound((f) => f?.map((x) => (x.id === p.id ? { ...x, relation } : x)) ?? null);
      await load();
    } catch (e) { setError(explain(e)); }
  }
  const PersonRow = (p: Person) => (
    <Row key={p.id} label={`@${p.username}`} onPress={() => router.push(`/user/${p.id}`)}>
      <Avatar name={p.username} /><T as="strong" style={{ flex: 1 }}>{p.username}</T>
      {ACTION[p.relation] ? <Button small kind={p.relation === 'sent' ? 'secondary' : 'primary'} label={ACTION[p.relation]} onPress={() => void act(p)} /> : <T as="small" tone="body">Friends</T>}
    </Row>
  );

  if (!uid) return (
    <Screen>
      <Heading title="Ranks" />
      <View style={{ padding: 24, gap: 16, alignItems: 'stretch' }}>
        <Camel size={96} solid sun />
        <T as="heading">Race your friends each week.</T>
        <T tone="body">Make a free account to add friends, compare focus time and keep your map on every device.</T>
        {supabase ? <Button label={me ? 'Pick a username' : 'Make a free account'} onPress={() => router.push('/sign-in')} /> : <T tone="body">Accounts are not set up in this build.</T>}
      </View>
    </Screen>
  );

  const requests = people.filter((p) => p.relation === 'received');
  const sent = people.filter((p) => p.relation === 'sent');
  return (
    <Screen onRefresh={load}>
      <Heading title="Ranks" right={<View style={{ flexDirection: 'row', gap: 8 }}><Chip label="This week" on={back === 0} onPress={() => setBack(0)} /><Chip label="Last" on={back === 1} onPress={() => setBack(1)} /></View>} />
      {error ? <View style={{ padding: 24, gap: 8 }}><T accessibilityLiveRegion="polite">{error}</T><Link label="Try again" onPress={() => void load()} /></View> : null}
      {requests.length > 0 && <Section title={`Requests (${requests.length})`}><View>{requests.map(PersonRow)}</View></Section>}
      <Section title="Focus time" right={<T as="small" tone="body">Mon to Sun</T>}>
        {!ranks ? (!error && <Loading />) : ranks.map((r, i) => (
          <Row key={r.id} last={i === ranks.length - 1} label={`Number ${i + 1}, ${r.username}, ${duration(Number(r.focus_s))}`} onPress={() => (r.id === uid ? router.navigate('/profile') : router.push(`/user/${r.id}`))}>
            <T as="label" tone={i ? 'body' : 'ink'} style={{ width: 20 }}>{i + 1}</T>
            <Avatar name={r.username ?? '?'} />
            <View style={{ flex: 1, gap: 6 }}>
              <T as="strong" numberOfLines={1}>{r.username}{r.id === uid ? ' (you)' : ''}</T>
              <View style={{ flexDirection: 'row', gap: 3 }}>{r.days.map((d, k) => <Swatch key={k} level={level(d)} />)}</View>
            </View>
            <View style={{ alignItems: 'flex-end' }}><T as="label">{duration(Number(r.focus_s))}</T><T as="caption" tone="body">{Math.round(miles(Number(r.meters)))} mi</T></View>
          </Row>
        ))}
        {ranks?.length === 1 && <T tone="body">Add a friend to start the race.</T>}
      </Section>
      <Section title="Add friends" right={<T as="small" tone="body">you are @{me!.username}</T>}>
        <Field label="Search by username" placeholder="@username" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
        {found && (found.length ? <View>{found.map(PersonRow)}</View> : <T tone="body">No one by that name.</T>)}
        <Button kind="secondary" label="Invite a friend" onPress={() => void Share.share({ message: `Race me on Nomad, the study timer that drives across the map. I am @${me!.username}. ${SITE}` }).catch(() => {})} />
        {!found && sent.length > 0 && <View><T as="small" tone="body">Waiting for a reply</T>{sent.map(PersonRow)}</View>}
      </Section>
    </Screen>
  );
}
