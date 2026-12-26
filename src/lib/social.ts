import type { PathPoint } from '../core/route';
import type { StudySession } from '../core/stats';
import { supabase } from './supabase';

export type Relation = 'none' | 'friends' | 'sent' | 'received';
export interface Person { id: string; username: string; bio: string; relation: Relation }
export interface Rank { id: string; username: string | null; focus_s: number; meters: number; days: number[] }
export interface PublicProfile {
  id: string; username: string; bio: string; relation: Relation; friends: number;
  /** Present only for friends. */
  home?: number | null; sessions?: StudySession[]; trips?: { id: string; from: number; to: number; path: PathPoint[] }[];
}
async function rpc<T>(fn: string, args?: object): Promise<T> {
  if (!supabase) throw new Error('unavailable');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}
export const social = {
  leaderboard: (from: string) => rpc<Rank[]>('leaderboard', { p_from: from }),
  friends: () => rpc<Person[]>('my_friends'),
  search: (q: string) => rpc<Person[]>('search_users', { p_query: q }),
  add: (id: string) => rpc<Relation>('add_friend', { p_user: id }),
  remove: (id: string) => rpc<void>('remove_friend', { p_user: id }),
  block: (id: string) => rpc<void>('block_user', { p_user: id }),
  unblock: (id: string) => rpc<void>('unblock_user', { p_user: id }),
  blocks: () => rpc<{ id: string; username: string }[]>('my_blocks'),
  report: (id: string, reason: string) => rpc<void>('report_user', { p_user: id, p_reason: reason }),
  profile: (id: string) => rpc<PublicProfile | null>('get_profile', { p_user: id }),
};
