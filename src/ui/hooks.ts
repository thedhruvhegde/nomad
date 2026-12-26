import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { localDay } from '../core/stats';

/** Current time, ticking while the app is in front and catching up on return. */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const beat = () => setNow(Date.now());
    const id = setInterval(beat, everyMs);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && beat());
    return () => { clearInterval(id); sub.remove(); };
  }, [everyMs]);
  return now;
}
export const useToday = () => localDay(new Date(useNow(60_000)));
