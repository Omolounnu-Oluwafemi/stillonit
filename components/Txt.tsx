import { Text, type TextProps } from 'react-native';
import { fixed, type, type light } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

type Props = TextProps & {
  kind?: keyof typeof type;
  /** A theme colour, or onSun for text on yellow. */
  color?: keyof typeof light | 'onSun';
};

/** All text in the app. Big text grows less with the phone's text size, so it still fits. */
export function Txt({ kind = 'body', color = 'ink', style, ...rest }: Props) {
  const colors = useColors();
  return (
    <Text
      maxFontSizeMultiplier={type[kind].fontSize > 24 ? 1.2 : 1.6}
      {...rest}
      style={[type[kind], { color: color === 'onSun' ? fixed.onSun : colors[color] }, style]}
    />
  );
}
