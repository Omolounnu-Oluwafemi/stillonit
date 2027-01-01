import { Pressable, StyleSheet, View } from 'react-native';
import type { HabitSummary } from '@/domain/habit';
import { RANKS } from '@/domain/ranks';
import { radius, size, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { ProgressBar } from './ProgressBar';
import { RankBadge } from './RankBadge';
import { Txt } from './Txt';

/** The rank, what comes next and how far along. `back` says the rank is still there after a gap. */
export function RankRow({ habit, back = false, onPress }: { habit: HabitSummary; back?: boolean; onPress?: () => void }) {
  const colors = useColors();
  const { name } = RANKS[habit.rank];
  const line = back && habit.rank > 0 ? `Rank kept. ${habit.nextStep}` : habit.nextStep;
  return (
    <Pressable
      accessible accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={`Your rank: ${name}. ${line}`}
      disabled={!onPress} onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.soft, opacity: pressed ? 0.7 : 1 }]}
    >
      <RankBadge rank={habit.rank} />
      <View style={styles.words}>
        <Txt kind="rankName">{name}</Txt>
        <Txt kind="small" color="mute" style={styles.line}>{line}</Txt>
        <ProgressBar value={habit.toNext} height={size.track} track={colors.line} fill={colors.blue} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    borderRadius: radius.box, paddingVertical: 14, paddingHorizontal: space.box,
  },
  words: { flex: 1 },
  line: { marginBottom: 8 },
});
