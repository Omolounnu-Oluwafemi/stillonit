import { StyleSheet, View } from 'react-native';
import type { HabitSummary } from '@/domain/habit';
import { radius } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Txt } from './Txt';

/** Nothing before the first reading day. After a gap it offers a fresh start instead of a zero. */
export function StreakPill({ habit }: { habit: HabitSummary }) {
  const colors = useColors();
  if (habit.lastDays.length === 0) return null;
  return (
    <View style={[styles.pill, { backgroundColor: colors.soft }]}>
      <Txt kind="pill">{habit.streak > 0 ? `${habit.streak}-day streak` : 'New streak'}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({ pill: { borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 } });
