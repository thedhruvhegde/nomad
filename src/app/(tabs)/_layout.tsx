import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../lib/store';
import { Icon } from '../../ui/art';
import { T, Touch } from '../../ui/kit';
import { color } from '../../ui/theme';

const TABS = { index: ['Drive', 'drive'], map: ['Map', 'map'], ranks: ['Ranks', 'ranks'], profile: ['Profile', 'profile'] } as const;

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();
  const hasHome = useStore((s) => s.home != null);
  const driving = useStore((s) => s.active != null);
  if (!hasHome) return <Redirect href="/welcome" />;
  if (driving) return <Redirect href="/drive" />;
  return (
    <Tabs screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: color.canvas } }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: color.hairline, backgroundColor: color.canvas, paddingBottom: bottom }}>
          {state.routes.map((r, i) => {
            const on = state.index === i;
            const [name, icon] = TABS[r.name as keyof typeof TABS];
            return (
              <Touch touch="pick" give={0.9} key={r.key} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: on }} style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}
                onPress={() => { const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (!on && !e.defaultPrevented) navigateToTab(r.key); }}>
                <Icon name={icon} tint={on ? color.ink : color.mute} />
                <T as="caption" maxFontSizeMultiplier={1.2} tone={on ? 'ink' : 'body'} style={on && { fontWeight: '500' }}>{name}</T>
              </Touch>
            );
          })}
        </View>
      )}>
      <Tabs.Screen name="index" /><Tabs.Screen name="map" /><Tabs.Screen name="ranks" /><Tabs.Screen name="profile" />
    </Tabs>
  );
}
