import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { goHome } from '@/components/goHome';
import { Problem } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { timeText } from '@/components/timeText';
import { Txt } from '@/components/Txt';
import { usePermission } from '@/components/usePermission';
import { useToday } from '@/components/useToday';
import { askPermission, syncReminders } from '@/data/notify';
import { dailyWords } from '@/domain/reminders';
import { radius, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

const close = () => (router.canGoBack() ? router.back() : goHome());

/** Shown after making a plan, before the iPhone's own question, because the iPhone asks only once. */
export default function Reminders() {
  const db = useSQLiteContext();
  const colors = useColors();
  const { permission, recheck } = usePermission();
  const { loaded } = useToday();
  const [saidNo, setSaidNo] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The only place that closes the screen after a yes, here or in the iPhone's Settings, so it can't close twice.
  useEffect(() => {
    if (permission !== 'on') return;
    syncReminders(db);
    close();
  }, [db, permission]);

  if (!loaded || permission === null || permission === 'on') return <Screen />;
  const { today } = loaded;
  if (today.kind === 'noBook' || today.kind === 'noPlan') return <Redirect href="/" />;

  const turnOn = async () => {
    setAsking(true);
    setProblem(null);
    try {
      if (await askPermission()) await recheck(); // The effect above closes the screen.
      else setSaidNo(true);
    } catch (e) {
      console.error(e);
      setProblem('That didn’t work. Please try again.');
    }
    setAsking(false);
  };

  const help = saidNo || permission === 'off';
  const day = today.goalLeft ?? today.next;
  const time = today.plan.reminderTime;
  const sample = day && dailyWords(day);

  return (
    <Screen
      footer={
        <>
          <Problem message={problem} />
          {help
            ? <Button title="Open iPhone Settings" onPress={() => Linking.openSettings()} />
            : <Button title="Turn on reminders" onPress={turnOn} disabled={asking} />}
        </>
      }
    >
      <View style={styles.right}><Button kind="link" title="Not now" onPress={close} /></View>
      {sample && (
        <View style={[styles.panel, { backgroundColor: colors.blue }]}>
          <View style={[styles.sample, { backgroundColor: colors.app }]}>
            <Txt kind="button">{sample.title}</Txt>
            <Txt kind="small" color="mute">{sample.body}</Txt>
          </View>
        </View>
      )}
      {help ? (
        <>
          <Txt kind="title" accessibilityRole="header">Reminders are off for now</Txt>
          <Txt>You can turn them on in your iPhone’s Settings whenever you like:</Txt>
          <View style={styles.steps}>
            <Txt>1. Tap “Open iPhone Settings” below.</Txt>
            <Txt>2. Tap Notifications.</Txt>
            <Txt>3. Turn on Allow Notifications, then come back here.</Txt>
          </View>
        </>
      ) : (
        <>
          <Txt kind="title" accessibilityRole="header">
            {time ? `A nudge at ${timeText(time)} keeps the habit going` : 'A nudge keeps the habit going'}
          </Txt>
          <Txt>One reminder on reading days. A second only if you haven’t read. Never more than two.</Txt>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  right: { flexDirection: 'row', justifyContent: 'flex-end' },
  panel: { borderRadius: radius.card, paddingVertical: 48, paddingHorizontal: space.box },
  sample: { borderRadius: radius.box, paddingVertical: 14, paddingHorizontal: space.box },
  steps: { gap: 4 },
});
