import { Pressable, StyleSheet } from 'react-native';
import { fixed, minTouch, radius, type } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Txt } from './Txt';

type Props = {
  title: string;
  onPress: () => void;
  /** main: blue. dark: for yellow backgrounds. plain: a quieter choice on a grey box. link: text only. */
  kind?: 'main' | 'dark' | 'plain' | 'link';
  disabled?: boolean;
  /** Put a link in the middle instead of on the left. */
  centred?: boolean;
};

export function Button({ title, onPress, kind = 'main', disabled = false, centred = false }: Props) {
  const colors = useColors();
  const background = { main: colors.blue, dark: fixed.darkButton, plain: colors.app, link: undefined }[kind];
  const text = { main: colors.on, dark: fixed.darkButtonText, plain: colors.ink, link: colors.blue }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        kind === 'link' ? styles.link : styles.box,
        centred && styles.centred,
        { backgroundColor: background, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Txt style={[type.button, styles.text, { color: text }]}>{title}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.button, paddingVertical: 14, paddingHorizontal: 18 },
  link: { minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start' },
  centred: { alignSelf: 'center' },
  text: { textAlign: 'center' },
});
