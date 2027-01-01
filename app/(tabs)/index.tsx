import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Box } from '@/components/Box';
import { Button } from '@/components/Button';
import { GoalCard } from '@/components/GoalCard';
import { HeavyBox } from '@/components/HeavyBox';
import { PageBars } from '@/components/PageBars';
import { canReadPdfs } from '@/components/PdfPages';
import { RankRow } from '@/components/RankRow';
import { Screen } from '@/components/Screen';
import { StreakPill } from '@/components/StreakPill';
import { Txt } from '@/components/Txt';
import { useToday } from '@/components/useToday';
import type { FinishedBook, Reading } from '@/data/plans';
import { count, longDate, pageRange, shortDate } from '@/domain/words';

const openProgress = () => router.navigate('/progress');
const openLog = () => router.push('/log');
/** The PDF, or the page question for a paper copy. */
const openBook = (today: Reading) => router.push(today.book.filePath && canReadPdfs ? '/reader' : '/log');
const LogLink = () => <Button kind="link" title="I read on paper, log my page" onPress={openLog} />;

/** Main, RestDay, Back, Heavy, Passed and Finished in docs/screens are all this screen on different days. */
export default function Today() {
  const { loaded, reload } = useToday();
  if (!loaded) return <Screen inTabs roomy />;
  const { date, today } = loaded;
  if (today.kind === 'noBook' || today.kind === 'noPlan') return <Redirect href="/welcome" />;
  if (today.habit.newRank !== null) return <Redirect href="/rank-up" />;
  if (today.finished) return <Finished today={today} book={today.finished} />;

  return (
    <Screen inTabs roomy>
      <View style={styles.header}>
        <View style={styles.title}>
          <Txt kind="small" color="mute">{longDate(date)}</Txt>
          <Txt kind="section" accessibilityRole="header">{today.book.title}</Txt>
        </View>
        <StreakPill habit={today.habit} />
      </View>
      {today.kind === 'outOfDays' ? (
        <OutOfDays today={today} />
      ) : (
        <>
          {today.welcomeBack && !today.heavy && <WelcomeBack today={today} />}
          {today.kind === 'goal' ? <Goal today={today} /> : <NoGoal today={today} />}
          {today.heavy ? (
            <HeavyBox heavy={today.heavy} plan={today.plan} onDone={reload} />
          ) : (
            <>
              {today.kind === 'goal' && <LogLink />}
              <RankRow habit={today.habit} back={today.welcomeBack} onPress={openProgress} />
              <View style={styles.progress}>
                <PageBars bars={today.bars} today={date} />
                <View style={styles.row}>
                  <Txt kind="button">{today.percentRead}% read</Txt>
                  <Txt kind="small" color="mute">Finish by {shortDate(today.plan.finishDate)}</Txt>
                </View>
              </View>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

function Goal({ today }: { today: Reading }) {
  const { goal, goalLeft } = today;
  if (!goal || !goalLeft) return null;
  const pages = goalLeft.pages === 1 ? 'page' : 'pages';
  return (
    <GoalCard
      number={`${goalLeft.pages}`}
      unit={goalLeft.pages === goal.pages ? `${pages} today` : `${pages} left today`}
      line={`${pageRange(goalLeft)}, about ${count(goalLeft.minutes, 'minute')}`}
    >
      <Button kind="dark" title="Start reading" onPress={() => openBook(today)} />
    </GoalCard>
  );
}

function NoGoal({ today }: { today: Reading }) {
  const title = today.kind === 'done' ? 'Done for today' : today.kind === 'rest' ? 'Rest day' : 'Starting soon';
  const { next } = today;
  return (
    <GoalCard title={title} line={next ? `Next: ${count(next.pages, 'page')} on ${shortDate(next.date)}` : undefined}>
      <Button kind="dark" title="Read ahead" onPress={() => openBook(today)} />
    </GoalCard>
  );
}

function WelcomeBack({ today }: { today: Reading }) {
  return (
    <Box>
      <Txt kind="section" accessibilityRole="header">Welcome back</Txt>
      <Txt>
        Your plan is adjusted to {count(today.pagesADay, 'page')} a day. You finish by {shortDate(today.plan.finishDate)}.
      </Txt>
    </Box>
  );
}

function OutOfDays({ today }: { today: Reading }) {
  return (
    <>
      <Box alert>
        <Txt kind="section" accessibilityRole="header">
          {today.finishDatePassed ? 'Your finish date has passed' : 'No reading days left'}
        </Txt>
        <Txt>
          You have {count(today.pagesLeft, 'page')} left. Pick a new date and carry on from page {today.plan.pageReached + 1}.
        </Txt>
        <Button title="Choose a new date" onPress={() => router.push('/change-plan')} />
      </Box>
      <LogLink />
    </>
  );
}

function Finished({ today, book }: { today: Reading; book: FinishedBook }) {
  return (
    <Screen inTabs roomy>
      <GoalCard finish title="You finished the book" line={`${count(today.bookPages, 'page')} in ${count(book.daysRead, 'reading day')}`}>
        <Button kind="dark" title="Choose my next book" onPress={() => router.push('/add-book')} />
      </GoalCard>
      <RankRow habit={today.habit} onPress={openProgress} />
      <Box>
        <Txt kind="button">Your rank and kept days carry on</Txt>
        <Txt kind="small" color="mute">Start the next book within a week to keep the rhythm.</Txt>
      </Box>
      {book.notes.length > 0 && (
        <View style={styles.notes}>
          <Txt kind="section" accessibilityRole="header">What you wanted to remember</Txt>
          {book.notes.map((n) => (
            <Box key={n.id}>
              <Txt>{n.text}</Txt>
              <Txt kind="small" color="mute">Page {n.page}</Txt>
            </Box>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { flex: 1, gap: 4 },
  progress: { gap: 12 },
  notes: { gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
