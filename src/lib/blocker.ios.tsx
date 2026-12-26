import Constants from 'expo-constants';
import type * as DeviceActivity from 'react-native-device-activity';
import type { Phase } from '../core/pomodoro';

const SELECTION = 'nomad-blocked-apps';
/** Set by NOMAD_SCREEN_TIME=1 at build time, once Apple grants the Family Controls entitlement. */
const enabled = Constants.expoConfig?.extra?.screenTime === true;
const da: typeof DeviceActivity | null = enabled ? require('react-native-device-activity') : null;
export const blockingAvailable = !!da && da.isAvailable();

export async function authorizeBlocking(): Promise<boolean> {
  if (!da) return false;
  try { await da.requestAuthorization('individual'); return da.getAuthorizationStatus() === 2; } catch { return false; }
}

export function blockedSummary(): string {
  if (!da) return '';
  const m = da.activitySelectionMetadata({ activitySelectionId: SELECTION });
  if (!m) return 'none selected';
  const parts = [[m.applicationCount, 'apps'], [m.categoryCount, 'categories'], [m.webDomainCount, 'sites']].filter(([n]) => n).map((p) => p.join(' '));
  return parts.join(', ') || 'none selected';
}

const clock = (d: Date) => ({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() });
/** iOS refuses monitoring windows shorter than 15 minutes. */
const WINDOW = 16 * 60_000;

/**
 * Block now, and hand iOS a schedule so blocking lifts for breaks and at the end
 * even if Nomad is suspended or killed. iOS allows 20 monitors, two per focus block.
 */
export async function armBlocking(phases: Phase[], elapsed: number): Promise<void> {
  if (!da || da.getAuthorizationStatus() !== 2 || !da.getFamilyActivitySelectionId(SELECTION)) return;
  disarmBlocking();
  da.updateShield(
    { title: 'You are driving', subtitle: 'This app is blocked until your next stop.', primaryButtonLabel: 'Keep driving',
      backgroundColor: { red: 255, green: 255, blue: 255 }, titleColor: { red: 0, green: 0, blue: 0 }, subtitleColor: { red: 115, green: 115, blue: 115 },
      primaryButtonBackgroundColor: { red: 0, green: 0, blue: 0 }, primaryButtonLabelColor: { red: 255, green: 255, blue: 255 } },
    { primary: { behavior: 'close' } },
  );
  const zero = Date.now() - elapsed * 1000;
  let at = 0;
  for (let i = 0; i < phases.length; i++) {
    const start = zero + at * 1000;
    at += phases[i].seconds;
    const end = zero + at * 1000;
    if (phases[i].kind !== 'focus' || end <= Date.now()) continue;
    if (start <= Date.now()) da.blockSelection({ activitySelectionId: SELECTION });
    else {
      const on = `nomad-on-${i}`;
      da.configureActions({ activityName: on, callbackName: 'intervalDidStart', actions: [{ type: 'blockSelection', familyActivitySelectionId: SELECTION }] });
      await da.startMonitoring(on, { intervalStart: clock(new Date(start)), intervalEnd: clock(new Date(start + WINDOW)), repeats: false }, []);
    }
    const off = `nomad-off-${i}`;
    da.configureActions({ activityName: off, callbackName: 'intervalDidEnd', actions: [{ type: 'unblockSelection', familyActivitySelectionId: SELECTION }] });
    await da.startMonitoring(off, { intervalStart: clock(new Date(end - WINDOW)), intervalEnd: clock(new Date(end)), repeats: false }, []);
  }
}

export function disarmBlocking(): void {
  if (!da) return;
  const ours = da.getActivities().filter((n) => n.startsWith('nomad-'));
  if (ours.length) { da.stopMonitoring(ours); ours.forEach(da.cleanUpAfterActivity); }
  da.unblockSelection({ activitySelectionId: SELECTION });
}

/** Apple's own picker. Nomad only ever receives opaque tokens, never app names. */
export function AppPicker({ onClose }: { onClose(): void }) {
  if (!da) return null;
  const Sheet = da.DeviceActivitySelectionSheetViewPersisted;
  return <Sheet style={{ width: 1, height: 1, position: 'absolute' }} familyActivitySelectionId={SELECTION} onDismissRequest={onClose} />;
}
