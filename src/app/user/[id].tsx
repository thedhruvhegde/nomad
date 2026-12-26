import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, View } from 'react-native';
import { explain } from '../../lib/auth';
import { social, type PublicProfile } from '../../lib/social';
import { Button, Heading, Link, Screen, Section, T } from '../../ui/kit';
import { ProfileStats } from '../../ui/ProfileView';
import { color } from '../../ui/theme';

const NONE: never[] = [];
const back = () => (router.canGoBack() ? router.back() : router.replace('/ranks'));

export default function User() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [p, setP] = useState<PublicProfile | null | undefined>();
  const [note, setNote] = useState('');
  const load = useCallback(() => social.profile(id).then(setP, (e) => setNote(explain(e))), [id]);
  useEffect(() => { void load(); }, [load]);
  const run = (f: () => Promise<unknown>, then?: () => void) => () => { f().then(then ?? load, (e) => setNote(explain(e))); };
  const ask = (title: string, body: string, action: string, go: () => void) =>
    Platform.OS === 'web' ? go() : Alert.alert(title, body, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: go }]);

  return (
    <Screen>
      <Heading title={p ? p.username : 'Profile'} right={<Button small kind="secondary" label="Close" onPress={back} />} />
      {note ? <T accessibilityLiveRegion="polite" style={{ padding: 24 }}>{note}</T> : null}
      {p === undefined && !note && <ActivityIndicator color={color.ink} />}
      {p === null && <T style={{ padding: 24 }}>That profile is not available.</T>}
      {p && (
        <>
          <View style={{ paddingHorizontal: 24, paddingBottom: 16, gap: 16 }}>
            {p.bio && !p.sessions ? <T>{p.bio}</T> : null}
            <T as="small" tone="body">{p.friends} friend{p.friends === 1 ? '' : 's'}</T>
            {p.relation === 'none' && <Button label="Add friend" onPress={run(() => social.add(p.id))} />}
            {p.relation === 'received' && <Button label="Accept request" onPress={run(() => social.add(p.id))} />}
            {p.relation === 'sent' && <Button kind="secondary" label="Cancel request" onPress={run(() => social.remove(p.id))} />}
            {!p.sessions && <T tone="body">Become friends to see their map and study time.</T>}
          </View>
          {p.sessions && <ProfileStats name={p.username} bio={p.bio} sessions={p.sessions} home={p.home} arrivals={p.trips ?? NONE} />}
          <Section title="Manage">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 24 }}>
              {p.relation === 'friends' && <Link tone="body" label="Remove friend" onPress={() => ask(`Remove @${p.username}?`, 'You will leave each other\'s leaderboard.', 'Remove', run(() => social.remove(p.id)))} />}
              <Link tone="body" label="Report" onPress={() => ask(`Report @${p.username}?`, 'We will review their username and bio.', 'Report', run(() => social.report(p.id, 'profile content'), () => setNote('Report sent.')))} />
              <Link tone="body" label="Block" onPress={() => ask(`Block @${p.username}?`, 'Neither of you will be able to find the other.', 'Block', run(() => social.block(p.id), back))} />
            </View>
          </Section>
        </>
      )}
    </Screen>
  );
}
