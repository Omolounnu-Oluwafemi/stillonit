import { StyleSheet, View } from 'react-native';
import type { CalendarDay, Month } from '@/domain/calendar';
import { count, longDate, monthName, SHORT_DAYS } from '@/domain/words';
import { fixed, radius, size, type light } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Txt } from './Txt';

type Kind = CalendarDay['kind'];

const look = (kind: Kind, colors: typeof light) => ({
  kept: { backgroundColor: colors.blue },
  today: { backgroundColor: colors.sun },
  planned: { backgroundColor: colors.soft },
  missed: { borderColor: colors.red },
  frozen: { borderColor: colors.blue },
  rest: {},
})[kind];

const WORDS: Record<Kind, string> = {
  kept: 'kept', today: 'today', planned: 'planned', missed: 'missed', frozen: 'frozen', rest: 'rest day',
};

export function MonthGrid({ month }: { month: Month }) {
  const colors = useColors();
  const squares = [...Array<null>(month.blanks).fill(null), ...month.days];
  const weeks = Array.from({ length: Math.ceil(squares.length / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => squares[w * 7 + i] ?? null));
  return (
    <View style={styles.month}>
      <Txt kind="section" accessibilityRole="header">{monthName(month.month)}</Txt>
      <View style={styles.weeks}>
        <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {SHORT_DAYS.map((d) => <Txt key={d} kind="day" color="mute" maxFontSizeMultiplier={1.1} style={styles.name}>{d}</Txt>)}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((day, i) => day === null ? <View key={i} style={styles.blank} /> : <Day key={i} day={day} colors={colors} />)}
          </View>
        ))}
      </View>
    </View>
  );
}

function Day({ day, colors }: { day: CalendarDay; colors: typeof light }) {
  const color = { color: day.kind === 'kept' ? colors.on : day.kind === 'today' ? fixed.onSun : colors.ink };
  return (
    <View
      accessible
      accessibilityLabel={[longDate(day.date), day.pages > 0 && count(day.pages, 'page'), WORDS[day.kind]].filter(Boolean).join(', ')}
      style={[styles.day, look(day.kind, colors)]}
    >
      <Txt kind="dayNumber" maxFontSizeMultiplier={1.1} style={color}>{Number(day.date.slice(8))}</Txt>
      {day.pages > 0 && <Txt kind="day" maxFontSizeMultiplier={1.1} style={color}>{day.pages}p</Txt>}
    </View>
  );
}

/** What the colours mean. Freezes are only explained once there is one. */
export function MonthKey({ frozen }: { frozen: boolean }) {
  const colors = useColors();
  const items: [string, Kind][] = [['Kept', 'kept'], ['Today', 'today'], ['Planned', 'planned'], ['Missed', 'missed']];
  if (frozen) items.push(['Saved by a freeze', 'frozen']);
  return (
    <View style={styles.key}>
      {items.map(([name, kind]) => (
        <View key={kind} style={styles.item}>
          <View style={[styles.swatch, look(kind, colors), kind === 'planned' && { backgroundColor: colors.line }]} />
          <Txt kind="small">{name}</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  month: { gap: 12 },
  weeks: { gap: 4 },
  week: { flexDirection: 'row', gap: 4 },
  name: { flex: 1, textAlign: 'center' },
  blank: { flex: 1, borderWidth: size.outline, borderColor: 'transparent' },
  // Every square has an edge, often invisible, so the columns stay in line.
  day: {
    flex: 1, height: size.day, borderRadius: radius.day, alignItems: 'center', paddingTop: 2,
    borderWidth: size.outline, borderColor: 'transparent',
  },
  key: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: {
    width: size.swatch, height: size.swatch, borderRadius: radius.swatch,
    borderWidth: size.outline, borderColor: 'transparent',
  },
});
