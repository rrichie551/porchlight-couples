import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Fraunces_400Regular, Fraunces_400Regular_Italic, Fraunces_500Medium } from '@expo-google-fonts/fraunces';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { AppProvider, useApp, type Demo } from './src/state/AppContext';
import { InviteStep, JoinScreen, NameStep, Welcome } from './src/screens/Onboarding';
import Home from './src/screens/Home';
import { PackScreen, ThreadScreen } from './src/screens/Packs';
import Paywall from './src/screens/Paywall';
import Settings from './src/screens/Settings';
import { Logo } from './src/ui/Icon';
import { colors } from './src/ui/theme';
import { loadDemo } from './src/demo';

function Router() {
  const { ready, route } = useApp();
  if (!ready) return <View testID="boot-splash" accessible accessibilityLabel="Starting Porchlight" style={st.splash}><Logo size={84} /></View>;
  switch (route.name) {
    case 'welcome': return <Welcome />;
    case 'name': return <NameStep then={route.then} />;
    case 'invite': return <InviteStep />;
    case 'join': return <JoinScreen />;
    case 'home': return <Home tab={route.tab} />;
    case 'pack': return <PackScreen id={route.id} />;
    case 'thread': return <ThreadScreen key={route.key} threadKey={route.key} />;
    case 'paywall': return <Paywall source={route.source} />;
    case 'settings': return <Settings />;
  }
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ Fraunces_400Regular, Fraunces_400Regular_Italic, Fraunces_500Medium, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  // Never leave someone on a blank screen: if fonts are slow or fail, carry on with system fonts.
  const [fontWait, setFontWait] = useState(true);
  useEffect(() => { const t = setTimeout(() => setFontWait(false), 4000); return () => clearTimeout(t); }, []);
  const fontsReady = fontsLoaded || !!fontError || !fontWait;
  const [demo, setDemo] = useState<Demo | null | undefined>(Platform.OS === 'web' ? undefined : null);
  useEffect(() => {
    if (Platform.OS === 'web') loadDemo().then(setDemo).catch((e) => { console.error('demo failed', e); setDemo(null); });
  }, []);
  if (demo === undefined || !fontsReady) return <View testID="boot-fonts" accessible accessibilityLabel="Loading Porchlight" style={st.splash} />;
  return (
    <SafeAreaProvider>
      <AppProvider demo={demo}>
        <StatusBar style="dark" />
        <View style={{ flex: 1, backgroundColor: colors.paper }}>
          <Router />
        </View>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  splash: { flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
});
