import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { MonthGrid, MonthKey } from '@/components/MonthGrid';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useToday } from '@/components/useToday';
import { calendar } from '@/domain/calendar';
import { count, shortDate } from '@/domain/words';

export default function Plan() {
  const { loaded } = useToday();
  if (!loaded) return <Screen inTabs />;
  const { date, today } = loaded;
  if (today.kind === 'noBook' || today.kind === 'noPlan') return <Redirect href="/welcome" />;
  const { plan, pagesLeft, readingDaysLeft } = today;

  const summary =
    today.kind === 'finished' ? 'You finished this book.'
    : today.kind === 'outOfDays' ? `${count(pagesLeft, 'page')} left and no reading days. Pick a new finish date to carry on.`
    : `${count(pagesLeft, 'page')} left over ${count(readingDaysLeft, 'reading day')}. Finish by ${shortDate(plan.finishDate)}.`;

  return (
    <Screen inTabs>
      <View style={styles.top}>
        <Txt kind="title" accessibilityRole="header">Your plan</Txt>
        {today.kind !== 'finished' && <Button kind="link" title="Change" onPress={() => router.push('/change-plan')} />}
      </View>
      <Txt>{summary}</Txt>
      {calendar(today.bars, plan.startDate, plan.finishDate, date).map((m) => <MonthGrid key={m.month} month={m} />)}
      <MonthKey frozen={today.bars.some((b) => b.status === 'frozen')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
