import * as AppleAuthentication from 'expo-apple-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { explain, useAuth } from '../lib/auth';
import { Button, Field, Heading, Link, Screen, T } from '../ui/kit';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function SignIn() {
  const { me, signIn, signUp, signInWithApple, saveProfile } = useAuth();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'up' | 'in'>(params.mode === 'in' ? 'in' : 'up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { if (me?.username) leave(); }, [me?.username]);

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setNote('');
    try { await f(); } catch (e) { if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') setNote(explain(e)); } finally { setBusy(false); }
  };
  const submit = () => run(async () => {
    if (mode === 'in') return signIn(email, password);
    if ((await signUp(email, password)) === 'check_email') { setMode('in'); setNote('Check your email, confirm it, then sign in.'); }
  });

  if (me && me.username === null) return (
    <Screen>
      <Heading title="Pick a username" />
      <View style={{ padding: 24, gap: 16 }}>
        <T tone="body">Friends use it to find you.</T>
        <Field label="Username" placeholder="roadscholar" value={username} onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9_]/g, ''))} autoCapitalize="none" autoCorrect={false} maxLength={20} autoFocus />
        {note ? <T accessibilityLiveRegion="polite">{note}</T> : null}
        <Button label="Save username" busy={busy} disabled={username.length < 3} onPress={() => run(() => saveProfile(username, me.bio))} />
      </View>
    </Screen>
  );
  return (
    <Screen>
      <Heading title={Platform.OS === 'ios' ? 'Your account' : mode === 'up' ? 'Make an account' : 'Sign in'} right={<Button small kind="secondary" label="Close" onPress={leave} />} />
      <View style={{ padding: 24, gap: 16 }}>
        <T tone="body">{mode === 'up' ? 'Free. Your map so far comes with you.' : 'Your map is waiting.'}{Platform.OS === 'ios' ? ' No password to remember.' : ''}</T>
        {Platform.OS === 'ios' && (
          <AppleAuthentication.AppleAuthenticationButton cornerRadius={24} style={{ height: 48 }} buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE} onPress={() => void run(signInWithApple)} />
        )}
        {note ? <T accessibilityLiveRegion="polite">{note}</T> : null}
        {/* The iPhone app signs in with Apple only. Email is kept for the web build that the tests drive. */}
        {Platform.OS !== 'ios' && (
          <>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" autoComplete="email" />
            <Field label={mode === 'up' ? 'Password (8 or more characters)' : 'Password'} value={password} onChangeText={setPassword} secureTextEntry textContentType={mode === 'up' ? 'newPassword' : 'password'} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} onSubmitEditing={() => void submit()} />
            <Button label={mode === 'up' ? 'Make account' : 'Sign in'} busy={busy} disabled={!email.includes('@') || password.length < 8} onPress={() => void submit()} />
            <Link label={mode === 'up' ? 'I have an account' : 'Make a new account'} onPress={() => { setMode(mode === 'up' ? 'in' : 'up'); setNote(''); }} />
          </>
        )}
      </View>
    </Screen>
  );
}
