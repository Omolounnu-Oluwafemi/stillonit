import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { radius, size, type } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Txt } from './Txt';

/** A small label above a field or a row of choices. */
export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.labelled}>
      <Txt kind="label">{label}</Txt>
      {children}
    </View>
  );
}

type InputProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /** The big number box on the Log screen. */
  big?: boolean;
};

export function Input({ label, big = false, ...rest }: InputProps) {
  const colors = useColors();
  return (
    <Labelled label={label}>
      <TextInput
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.2}
        selectionColor={colors.blue}
        {...rest}
        style={[
          styles.field,
          big ? styles.big : type.input,
          { borderColor: colors.field, backgroundColor: colors.app, color: colors.ink },
        ]}
      />
    </Labelled>
  );
}

/** What went wrong, in plain words. Read aloud as soon as it appears. */
export function Problem({ message }: { message: string | null }) {
  if (!message) return null;
  return <Txt color="red" kind="cardLine" accessibilityRole="alert" accessibilityLiveRegion="polite">{message}</Txt>;
}

const styles = StyleSheet.create({
  labelled: { gap: 4 },
  field: { height: size.field, borderWidth: size.border, borderRadius: radius.input, paddingHorizontal: 12 },
  big: { ...type.pageInput, height: size.pageField, borderRadius: radius.box, textAlign: 'center', paddingVertical: 0 },
});
