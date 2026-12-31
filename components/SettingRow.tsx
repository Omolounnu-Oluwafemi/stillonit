import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { localTime, toDate } from '@/data/clock';
import { minTouch, size } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Picker } from './PickerField';
import { timeText } from './timeText';
import { Txt } from './Txt';

/** One line on the Settings screen: a name on the left, and a value or switch on the right. */
export function SettingRow({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.row, { borderBottomColor: colors.line }]}>
      <View style={styles.words}>
        <Txt>{title}</Txt>
        {detail !== undefined && <Txt kind="small" color="mute">{detail}</Txt>}
      </View>
      {children}
    </View>
  );
}

/** A blue time. A tap opens the time picker. */
export function TimeValue({ label, time, onChange }: { label: string; time: string; onChange: (time: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${label}, ${timeText(time)}`}
        onPress={() => setOpen(true)} style={styles.time}
      >
        <Txt kind="button" color="blue">{timeText(time)}</Txt>
      </Pressable>
      {open && (
        <Picker
          label={label} mode="time" value={toDate('2000-01-01', time)}
          onChange={(d) => onChange(localTime(d))} onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.row, borderBottomWidth: 1, paddingVertical: 6,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
  },
  words: { flex: 1 },
  time: { minHeight: minTouch, minWidth: minTouch, justifyContent: 'center', alignItems: 'center' },
});
