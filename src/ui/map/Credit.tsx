import { Linking, Pressable } from 'react-native';
import { T } from '../kit';
import { radius } from '../theme';
/** OpenStreetMap's license requires this on every map. */
export const Credit = ({ bottom }: { bottom: number }) => (
  <Pressable accessibilityRole="link" hitSlop={12} onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')} style={{ position: 'absolute', left: 12, bottom, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 2 }}>
    <T as="caption" tone="charcoal" maxFontSizeMultiplier={1}>© OpenStreetMap</T>
  </Pressable>
);
