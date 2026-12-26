import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getState } from './store';

/** Light taps you can feel. Off on web and when the setting is off. */
export function feel(kind: 'pick' | 'press' | 'success') {
  if (Platform.OS === 'web' || !getState().haptics) return;
  const run = kind === 'pick' ? Haptics.selectionAsync() : kind === 'press' ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light) : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  void run.catch(() => {});
}
