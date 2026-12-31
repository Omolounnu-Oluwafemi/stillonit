import { StyleSheet, View } from 'react-native';
import type { TodaySummary } from '@/domain/days';
import { size } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

/** One bar for each reading day. Taller means more pages. */
export function PageBars({ bars, today }: { bars: TodaySummary['bars']; today: string }) {
  const colors = useColors();
  const most = Math.max(1, ...bars.map((b) => b.pages));
  const kept = bars.filter((b) => b.status === 'done').length;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Pages for each reading day. ${kept} of ${bars.length} days kept.`}
      style={[styles.row, { gap: bars.length > 100 ? 0 : 2 }]}
    >
      {bars.map((b) => (
        <View
          key={b.date}
          style={[styles.bar, {
            height: (size.bars * b.pages) / most,
            backgroundColor:
              b.status === 'done' ? colors.blue
              : b.status === 'missed' ? colors.red
              : b.status === 'frozen' ? colors.field
              : b.date === today ? colors.sun
              : colors.line,
          }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', height: size.bars },
  bar: { flex: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
});
