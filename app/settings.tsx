import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Box } from '@/components/Box';
import { Button } from '@/components/Button';
import { explain } from '@/components/explain';
import { Problem } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SettingRow, TimeValue } from '@/components/SettingRow';
import { timeText } from '@/components/timeText';
import { Txt } from '@/components/Txt';
import { usePermission } from '@/components/usePermission';
import { useToday } from '@/components/useToday';
import { localDate } from '@/data/clock';
import { syncReminders } from '@/data/notify';
import { changePlan } from '@/data/plans';
import { changeSettings, getSettings, type Settings as Saved } from '@/data/settings';
import { eveningTime, isQuiet } from '@/domain/reminders';
import { useColors } from '@/theme/useColors';

const QUIET = 'This is in your quiet hours, so it won’t come';

/** Opened from Progress. The account and book rows join in later steps. */
export default function Settings() {
  const db = useSQLiteContext();
  const colors = useColors();
  const { permission } = usePermission();
  const { loaded, reload } = useToday();
  const [settings, setSettings] = useState<Saved | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    getSettings(db).then(setSettings, (e) => setProblem(explain(e)));
  }, [db]);

  if (!loaded || !settings) return <Screen title="Settings"><Problem message={problem} /></Screen>;
  const { today } = loaded;
  const plan = today.kind === 'noBook' || today.kind === 'noPlan' || today.kind === 'finished' ? null : today.plan;
  const time = plan?.reminderTime ?? null;
  const evening = time && eveningTime(time);

  const save = async (task: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await task();
      syncReminders(db);
    } catch (e) {
      setProblem(explain(e));
    }
  };
  const change = (part: Partial<Saved>) => save(async () => setSettings(await changeSettings(db, part)));

  const eveningDetail =
    !settings.evening || !time ? 'Only if you haven’t read'
    : !evening ? 'This would be after midnight, so it won’t come'
    : isQuiet(evening, settings) ? QUIET
    : `At ${timeText(evening)}, only if you haven’t read`;

  return (
    <Screen title="Settings">
      {(permission === 'ask' || permission === 'off') && (
        <Box>
          <Txt kind="section" accessibilityRole="header">Reminders are off</Txt>
          <Txt>Turn them on to get a nudge on your reading days.</Txt>
          <Button title="Turn on reminders" onPress={() => router.push('/reminders')} />
        </Box>
      )}
      <Problem message={problem} />
      <View>
        {plan && (
          <SettingRow title="Daily reminder" detail={time && isQuiet(time, settings) ? QUIET : 'On reading days'}>
            <TimeValue
              label="Daily reminder" time={time ?? '20:00'}
              onChange={(reminderTime) => save(async () => {
                await changePlan(db, plan.id, { reminderTime }, localDate());
                await reload();
              })}
            />
          </SettingRow>
        )}
        <SettingRow title="Evening reminder" detail={eveningDetail}>
          <Switch
            accessibilityLabel="Evening reminder" value={settings.evening}
            onValueChange={(on) => change({ evening: on })}
            trackColor={{ true: colors.blue }}
          />
        </SettingRow>
        <SettingRow title="Quiet hours" detail={settings.quietStart === settings.quietEnd ? 'Off, because both times are the same' : undefined}>
          <View style={styles.times}>
            <TimeValue label="Quiet hours start" time={settings.quietStart} onChange={(quietStart) => change({ quietStart })} />
            <Txt kind="button" color="blue">–</Txt>
            <TimeValue label="Quiet hours end" time={settings.quietEnd} onChange={(quietEnd) => change({ quietEnd })} />
          </View>
        </SettingRow>
        <SettingRow title="Celebrate new ranks">
          <Switch
            accessibilityLabel="Celebrate new ranks" value={settings.celebrate}
            onValueChange={(on) => change({ celebrate: on })}
            trackColor={{ true: colors.blue }}
          />
        </SettingRow>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ times: { flexDirection: 'row', alignItems: 'center', gap: 2 } });
