import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { KeepReminders } from '@/components/KeepReminders';
import { localDate } from '@/data/clock';
import { closePastDays } from '@/data/plans';
import { migrate } from '@/data/schema';

SplashScreen.preventAutoHideAsync();

async function openDatabase(db: SQLiteDatabase) {
  await migrate(db);
  await closePastDays(db, localDate());
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Gabarito_700Bold,
    Gabarito_800ExtraBold,
  });
  // If a font fails to load, carry on with the iPhone's own font.
  const ready = loaded || error !== null;

  useEffect(() => {
    if (error) console.warn('Fonts did not load', error);
    if (ready) SplashScreen.hideAsync();
  }, [ready, error]);

  if (!ready) return null;

  return (
    <SQLiteProvider databaseName="stillonit.db" onInit={openDatabase}>
      <KeepReminders />
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </SQLiteProvider>
  );
}
