import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { GoalCard } from '@/components/GoalCard';
import { PageBars } from '@/components/PageBars';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useToday } from '@/components/useToday';
import type { Today as TodayState } from '@/data/plans';
import { count, longDate, pageRange, shortDate } from '@/domain/words';

type Reading = Exclude<TodayState, { kind: 'noBook' | 'noPlan' }>;

const openLog = () => router.push('/log');

export default function Today() {
  const loaded = useToday();
  if (!loaded) return <Screen inTabs />;
  const { date, today } = loaded;
  if (today.kind === 'noBook' || today.kind === 'noPlan') return <Redirect href="/welcome" />;

  return (
    <Screen inTabs>
      <View style={styles.header}>
        <Txt kind="small" color="mute">{longDate(date)}</Txt>
        <Txt kind="section" accessibilityRole="header">{today.book.title}</Txt>
      </View>
      <Card today={today} />
      {today.kind === 'goal' && <Button kind="link" title="I read on paper, log my page" onPress={openLog} />}
      <View style={styles.progress}>
        <PageBars bars={today.bars} today={date} />
        <View style={styles.row}>
          <Txt kind="button">{today.percentRead}% read</Txt>
          <Txt kind="small" color="mute">Finish by {shortDate(today.plan.finishDate)}</Txt>
        </View>
      </View>
    </Screen>
  );
}

// Step 2c replaces the plain cards here with the RestDay, Passed and Finished screens.
function Card({ today }: { today: Reading }) {
  const { goal, goalLeft, next } = today;
  if (today.kind === 'goal' && goal && goalLeft) {
    const pages = goalLeft.pages === 1 ? 'page' : 'pages';
    return (
      <GoalCard
        number={`${goalLeft.pages}`}
        unit={goalLeft.pages === goal.pages ? `${pages} today` : `${pages} left today`}
        line={`${pageRange(goalLeft)}, about ${count(goalLeft.minutes, 'minute')}`}
      >
        <Button kind="dark" title="Start reading" onPress={openLog} />
      </GoalCard>
    );
  }
  if (today.kind === 'finished') {
    return (
      <GoalCard title="You finished the book">
        <Button kind="dark" title="Choose my next book" onPress={() => router.push('/add-book')} />
      </GoalCard>
    );
  }
  if (today.kind === 'outOfDays') {
    return (
      <GoalCard
        title={today.finishDatePassed ? 'Your finish date has passed' : 'No reading days left'}
        line={`You have ${count(today.pagesLeft, 'page')} left. Carry on from page ${today.plan.pageReached + 1}.`}
      >
        <Button kind="dark" title="Log my page" onPress={openLog} />
      </GoalCard>
    );
  }
  const title = { done: 'Done for today', rest: 'Rest day', notStarted: 'Starting soon', goal: '' }[today.kind];
  return (
    <GoalCard title={title} line={next ? `Next: ${count(next.pages, 'page')} on ${shortDate(next.date)}` : undefined}>
      <Button kind="dark" title="Read ahead" onPress={openLog} />
    </GoalCard>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  progress: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
