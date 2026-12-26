import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { eraseLocal, openAccount } from './store';
import { supabase } from './supabase';
import { sync } from './sync';

/** username is null when not chosen yet, undefined when we could not load it (offline). */
export interface Me { id: string; username?: string | null; bio: string }
interface Auth {
  me: Me | null;
  loading: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<'signed_in' | 'check_email'>;
  signInWithApple(): Promise<void>;
  saveProfile(username: string, bio: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}
const Ctx = createContext<Auth | null>(null);
export const useAuth = () => useContext(Ctx)!;

const MESSAGES: [RegExp, string][] = [
  [/username_taken/, 'That username is taken. Try another.'],
  [/invalid_profile/, 'Use 3-20 letters, numbers or underscores.'],
  [/invalid login/i, 'Wrong email or password.'],
  [/already registered/i, 'That email already has an account. Sign in instead.'],
  [/not confirmed/i, 'Confirm your email first. Check your inbox.'],
  [/at least|weak/i, 'Use a password with 8 or more characters.'],
  [/rate limit/i, 'Too many tries. Wait a minute.'],
  [/network|fetch/i, 'No connection. Try again.'],
  [/unavailable/, 'That account is not available.'],
];
export function explain(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  return MESSAGES.find(([r]) => r.test(m))?.[1] ?? 'Something went wrong. Try again.';
}
const need = () => { if (!supabase) throw new Error('unavailable'); return supabase; };
const check = <T extends { error: unknown }>(r: T): T => { if (r.error) throw r.error; return r; };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (id: string | null) => {
    await openAccount(id);
    if (!id) { setMe(null); setLoading(false); return; }
    setMe((m) => (m?.id === id ? m : { id, bio: '' }));
    const { data } = await supabase!.from('profiles').select('username,bio').eq('id', id).maybeSingle();
    if (data) setMe({ id, username: data.username, bio: data.bio });
    setLoading(false);
    void sync();
  }, []);

  useEffect(() => {
    if (!supabase) { void load(null); return; }
    let last: string | null | undefined;
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      const id = session?.user.id ?? null;
      if (id === last) return;
      last = id;
      // Supabase holds a lock during this callback, so queries must wait a tick.
      setTimeout(() => void load(id), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  const value = useMemo<Auth>(() => ({
    me, loading,
    async signIn(email, password) { check(await need().auth.signInWithPassword({ email: email.trim(), password })); },
    async signUp(email, password) {
      const { data } = check(await need().auth.signUp({ email: email.trim(), password }));
      return data.session ? 'signed_in' : 'check_email';
    },
    async signInWithApple() {
      const nonce = Crypto.randomUUID();
      const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
      const c = await AppleAuthentication.signInAsync({ nonce: hashed, requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL] });
      if (!c.identityToken) throw new Error('unavailable');
      check(await need().auth.signInWithIdToken({ provider: 'apple', token: c.identityToken, nonce }));
    },
    async saveProfile(username, bio) {
      check(await need().rpc('save_profile', { p_username: username, p_bio: bio }));
      setMe((m) => m && { ...m, username: username.trim().toLowerCase(), bio: bio.trim() });
    },
    async signOut() { await sync(); await need().auth.signOut({ scope: 'local' }); },
    async deleteAccount() {
      check(await need().rpc('delete_account'));
      await eraseLocal();
      await need().auth.signOut({ scope: 'local' });
    },
  }), [me, loading]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
