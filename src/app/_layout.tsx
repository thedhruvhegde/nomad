import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../lib/auth';
import { useReady } from '../lib/store';
import { sync } from '../lib/sync';
import { color } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const ready = useReady();
  const [fonts, fontError] = useFonts(Platform.OS === 'ios' ? {} : { Nunito_600SemiBold, Nunito_700Bold });
  const show = ready && (fonts || !!fontError);
  useEffect(() => { if (show) SplashScreen.hide(); }, [show]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void sync(); });
    return () => sub.remove();
  }, []);
  if (!show) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.canvas } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="drive" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="arrival" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
      <Stack.Screen name="settings" />
      <Stack.Screen name="user/[id]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider><Navigator /></AuthProvider>
    </SafeAreaProvider>
  );
}
