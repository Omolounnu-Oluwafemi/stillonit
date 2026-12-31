import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fixed, radius, size, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Button } from './Button';
import { Labelled } from './Field';
import { Icon } from './Icon';
import { Txt } from './Txt';

type Props = {
  label: string;
  mode: 'date' | 'time';
  value: Date;
  /** The value in words. */
  text: string;
  minimum?: Date;
  onChange: (value: Date) => void;
};
type PickerProps = Omit<Props, 'text'> & { onClose: () => void };

/** Looks like an input. A tap opens the date or time picker over the screen. */
export function PickerField({ label, mode, value, text, minimum, onChange }: Props) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <Labelled label={label}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${text}`}
        onPress={() => setOpen(true)}
        style={[styles.field, { borderColor: colors.field, backgroundColor: colors.app }]}
      >
        <Txt kind="input" maxFontSizeMultiplier={1.2}>{text}</Txt>
        <Icon name={mode === 'date' ? 'plan' : 'clock'} color={colors.ink} size={20} />
      </Pressable>
      {open && <Picker {...{ label, mode, value, minimum, onChange }} onClose={() => setOpen(false)} />}
    </Labelled>
  );
}

/** The open date or time picker, over the screen. */
export function Picker(props: PickerProps) {
  const { mode, value, minimum, onChange, onClose } = props;
  if (Platform.OS === 'ios') return <PickerSheet {...props} />;
  // Android already shows its picker in a window of its own.
  return (
    <DateTimePicker
      mode={mode}
      value={value}
      minimumDate={minimum}
      onValueChange={(_event, chosen) => { onClose(); onChange(chosen); }}
      onDismiss={onClose}
    />
  );
}

/** The iPhone picker in a card at the bottom. Nothing changes until the reader taps Done. */
function PickerSheet({ label, mode, value, minimum, onChange, onClose }: PickerProps) {
  const colors = useColors();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { bottom } = useSafeAreaInsets();
  const [chosen, setChosen] = useState(value);
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.fill}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onClose} style={styles.shade} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.app, paddingBottom: Math.max(bottom, space.card) }]}
        >
          <Txt kind="section" accessibilityRole="header">{label}</Txt>
          <DateTimePicker
            mode={mode}
            value={chosen}
            minimumDate={minimum}
            display={mode === 'date' ? 'inline' : 'spinner'}
            themeVariant={scheme}
            accentColor={colors.blue}
            onValueChange={(_event, date) => setChosen(date)}
            style={styles.picker}
          />
          <Button title="Done" onPress={() => { onClose(); onChange(chosen); }} />
          <Button kind="link" centred title="Cancel" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  field: {
    height: size.field, borderWidth: size.border, borderRadius: radius.input, paddingHorizontal: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  fill: { flex: 1, justifyContent: 'flex-end' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: fixed.shade },
  sheet: {
    borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card,
    paddingHorizontal: space.card, paddingTop: space.card, gap: 8,
  },
  picker: { alignSelf: 'center' },
});
