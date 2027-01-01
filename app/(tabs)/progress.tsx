import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Box } from '@/components/Box';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/ProgressBar';
import { RankBadge } from '@/components/RankBadge';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useFresh } from '@/components/useFresh';
import { getProgress, type Note } from '@/data/progress';
import { nearCheckpoints, type Checkpoint } from '@/domain/checkpoints';
import { CHAPTER_POINTS, type HabitSummary, type PastDay } from '@/domain/habit';
import { RANKS } from '@/domain/ranks';
import { count, dayAndMonth } from '@/domain/words';
import { art, fixed, minTouch, radius, size, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

export default function Progress() {
  const colors = useColors();
  const { loaded } = useFresh(getProgress);
  return (
    <Screen inTabs roomy>
      <View style={styles.top}>
        <Txt kind="title" accessibilityRole="header">Progress</Txt>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Settings"
          onPress={() => router.push('/settings')} style={styles.settings}
        >
          <Icon name="settings" color={colors.blue} size={26} />
        </Pressable>
      </View>
      {loaded && (
        <>
          <Rank habit={loaded.data.habit} />
          <LastDays habit={loaded.data.habit} />
          <Numbers habit={loaded.data.habit} />
          {loaded.data.checkpoints.length > 0 && <Checkpoints all={loaded.data.checkpoints} />}
          <Notes notes={loaded.data.notes} />
        </>
      )}
    </Screen>
  );
}

function Rank({ habit }: { habit: HabitSummary }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.sun }]}>
      <View style={styles.rank}>
        <RankBadge rank={habit.rank} size={size.badgeCard} />
        <View style={styles.fill}>
          <Txt kind="small" color="onSun">Your rank</Txt>
          <Txt kind="rankTitle" color="onSun">{RANKS[habit.rank].name}</Txt>
          <Txt color="onSun">{count(habit.kept, 'kept day')}</Txt>
        </View>
      </View>
      <ProgressBar value={habit.toNext} height={size.trackCard} track={art.page} fill={fixed.badge} />
      <Txt kind="choice" color="onSun">{habit.nextStep}</Txt>
      <Button kind="dark" title="See all ranks" onPress={() => router.push('/ranks')} />
    </View>
  );
}

function LastDays({ habit: { lastDays, recentLine } }: { habit: HabitSummary }) {
  const colors = useColors();
  const look = (day: PastDay | undefined) =>
    day?.status === 'done' ? { backgroundColor: colors.blue, borderColor: colors.blue }
    : day?.status === 'frozen' ? { backgroundColor: colors.app, borderColor: colors.blue }
    : day ? { backgroundColor: colors.line, borderColor: colors.line }
    : { backgroundColor: colors.soft, borderColor: colors.soft };
  return (
    <View style={styles.part}>
      <Txt kind="section" accessibilityRole="header">Your last 10 reading days</Txt>
      <View style={styles.days} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 10 }, (_, i) => <View key={i} style={[styles.day, look(lastDays[i])]} />)}
      </View>
      <Txt kind="small" color="mute">{recentLine}</Txt>
      {lastDays.some((d) => d.status === 'frozen') && (
        <Txt kind="small" color="mute">A blue outline is a day when a freeze saved your streak.</Txt>
      )}
    </View>
  );
}

function Numbers({ habit }: { habit: HabitSummary }) {
  const colors = useColors();
  const items: [number, string][] = [
    [habit.points, habit.points === 1 ? 'point' : 'points'],
    [habit.streak, 'day streak'],
    [habit.freezes, habit.freezes === 1 ? 'freeze left' : 'freezes left'],
  ];
  return (
    <View style={styles.numbers}>
      {items.map(([number, name], i) => (
        <View key={i} accessible style={[styles.number, { backgroundColor: colors.soft }]}>
          <Txt kind="stat" numberOfLines={1} adjustsFontSizeToFit>{number}</Txt>
          <Txt kind="small">{name}</Txt>
        </View>
      ))}
    </View>
  );
}

function Checkpoints({ all }: { all: Checkpoint[] }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const shown = open ? all : nearCheckpoints(all);
  const hidden = all.length - shown.length;
  return (
    <View>
      <Txt kind="section" accessibilityRole="header">Checkpoints</Txt>
      {shown.map((c, i) => (
        <View
          key={i} accessible style={[styles.checkpoint, { borderBottomColor: colors.line }]}
          accessibilityLabel={`${c.title}, ${c.finished ? `finished, ${CHAPTER_POINTS} points` : c.date ? `planned for ${dayAndMonth(c.date)}` : 'not finished yet'}`}
        >
          <View style={[styles.dot, c.finished ? { backgroundColor: colors.blue, borderColor: colors.blue } : { borderColor: colors.field }]} />
          <Txt style={styles.fill}>{c.title}</Txt>
          <Txt kind="small" color="mute">{c.finished ? `+${CHAPTER_POINTS}` : c.date && dayAndMonth(c.date)}</Txt>
        </View>
      ))}
      {hidden > 0 && <Button kind="link" title={`And ${hidden} more`} onPress={() => setOpen(true)} />}
      {open && <Button kind="link" title="Show fewer" onPress={() => setOpen(false)} />}
    </View>
  );
}

function Notes({ notes }: { notes: Note[] }) {
  return (
    <View style={styles.part}>
      <Txt kind="section" accessibilityRole="header">Things to remember</Txt>
      {notes.length === 0 && (
        <Box><Txt kind="small" color="mute">Your notes after each session appear here, newest first.</Txt></Box>
      )}
      {notes.map((n) => (
        <Box key={n.id}>
          <Txt>{n.text}</Txt>
          <Txt kind="small" color="mute">{n.bookTitle}, page {n.page}</Txt>
        </Box>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  settings: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.card, padding: space.card, gap: 14 },
  rank: { flexDirection: 'row', alignItems: 'center', gap: space.gap },
  part: { gap: 10 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, height: size.keptDay, borderRadius: radius.kept, borderWidth: size.outline },
  numbers: { flexDirection: 'row', gap: 8 },
  number: { flex: 1, borderRadius: radius.box, paddingVertical: 14, paddingHorizontal: space.box },
  checkpoint: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1 },
  dot: { width: size.dot, height: size.dot, borderRadius: radius.pill, borderWidth: size.outline },
});
