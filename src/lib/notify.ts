import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getState } from './store';
import type { Phase } from '../core/pomodoro';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** Queue one local alert per phase change. `from` is seconds already elapsed in the plan. */
export async function scheduleAlerts(phases: Phase[], from: number, city: string) {
  if (Platform.OS === 'web') return;
  await cancelAlerts();
  if (!getState().alerts) return;
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return;
  let at = 0;
  for (let i = 0; i < phases.length; i++) {
    at += phases[i].seconds;
    const seconds = Math.round(at - from);
    if (seconds < 1) continue;
    const next = phases[i + 1];
    const content = !next
      ? { title: 'Drive complete', body: `Check your progress toward ${city}.` }
      : next.kind === 'rest'
        ? { title: 'Rest stop', body: `Take ${Math.round(next.seconds / 60)} minutes.` }
        : { title: 'Back on the road', body: `Next stop: ${city}.` };
    await Notifications.scheduleNotificationAsync({
      content: { ...content, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
    });
  }
}
export async function cancelAlerts() {
  if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync();
}
/** True when iOS will show alerts, asking first if it has not been asked. */
export async function allowAlerts(): Promise<boolean> {
  return Platform.OS === 'web' || (await Notifications.requestPermissionsAsync()).granted;
}
