import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { BookStack } from '@/components/BookStack';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';

export default function Welcome() {
  const focused = useIsFocused();
  return (
    <Screen
      sunny
      // "I already have an account" comes back in step 6.
      footer={<Button kind="dark" title="Add my first book" onPress={() => router.push('/add-book')} />}
    >
      {focused && <StatusBar style="dark" />}
      <View style={{ gap: 24, paddingTop: 24 }}>
        <BookStack />
        <View style={{ gap: 10 }}>
          <Txt kind="appName" color="onSun" accessibilityRole="header">StillOnIt</Txt>
          <Txt kind="slogan" color="onSun">{'Still reading.\nOne day at a time.'}</Txt>
        </View>
        <Txt kind="lead" color="onSun">
          Pick a book and a finish date. You get a few pages a day until it’s done.
        </Txt>
      </View>
    </Screen>
  );
}
