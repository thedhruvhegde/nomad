import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../../lib/auth';
import { social } from '../../lib/social';
import { useStore } from '../../lib/store';
import { supabase } from '../../lib/supabase';
import { pendingCount } from '../../lib/sync';
import { Button, Heading, Link, Screen, T } from '../../ui/kit';
import { ProfileStats } from '../../ui/ProfileView';

export default function Profile() {
  const { me } = useAuth();
  const sessions = useStore((s) => s.sessions);
  const trips = useStore((s) => s.trips);
  const home = useStore((s) => s.home);
  const pending = useStore(pendingCount);
  const arrivals = useMemo(() => trips.filter((t) => t.arrivedAt), [trips]);
  const [friends, setFriends] = useState<number | null>(null);
  useFocusEffect(useCallback(() => {
    if (me) social.friends().then((f) => setFriends(f.filter((p) => p.relation === 'friends').length), () => {});
  }, [me]));
  return (
    <Screen>
      <Heading title="Profile" right={<Button small kind="secondary" label="Settings" onPress={() => router.push('/settings')} />} />
      <View style={{ paddingHorizontal: 24, paddingBottom: 16, gap: 8 }}>
        {me ? (
          <View style={{ flexDirection: 'row', gap: 16 }}>
            {friends != null && <Link tone="body" label={`${friends} friend${friends === 1 ? '' : 's'}`} onPress={() => router.navigate('/ranks')} />}
            {me.username === null ? <Link label="Pick a username" onPress={() => router.push('/sign-in')} /> : <Link tone="body" label="Edit profile" onPress={() => router.push('/settings')} />}
          </View>
        ) : supabase ? <View style={{ gap: 16 }}><T tone="body">Your drives live on this phone only.</T><Button kind="secondary" label="Make a free account" onPress={() => router.push('/sign-in')} /></View> : null}
        {me && pending > 0 ? <T as="small" tone="body">{pending} drive{pending > 1 ? 's' : ''} waiting to sync</T> : null}
      </View>
      <ProfileStats mine name={me?.username ?? 'Nomad'} bio={me?.bio ?? ''} sessions={sessions} home={home} arrivals={arrivals} />
    </Screen>
  );
}
