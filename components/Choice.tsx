import { Pressable, StyleSheet } from 'react-native';
import { minTouch, radius, type } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Txt } from './Txt';

type Props = {
  title: string;
  selected: boolean;
  onPress: () => void;
  /** radio: one of a row. checkbox: any number of them. */
  role: 'radio' | 'checkbox';
  small?: boolean;
};

/** One option in a row, such as "2 months" or "Mon". */
export function Choice({ title, selected, onPress, role, small = false }: Props) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.box, { backgroundColor: selected ? colors.blue : colors.soft }]}
    >
      <Txt
        numberOfLines={1}
        maxFontSizeMultiplier={1.1}
        style={[small ? type.label : type.choice, { color: selected ? colors.on : colors.ink }]}
      >
        {title}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, height: minTouch, borderRadius: radius.input, alignItems: 'center', justifyContent: 'center' },
});
