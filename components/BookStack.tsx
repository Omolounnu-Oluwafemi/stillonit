import Svg, { Path, Rect } from 'react-native-svg';
import { art, fixed, light } from '@/theme/theme';

/** The three books on the Welcome screen. The picture looks the same in both modes. */
export function BookStack() {
  return (
    <Svg
      accessible accessibilityRole="image" accessibilityLabel="A stack of three books with a red bookmark"
      width="100%" style={{ aspectRatio: 350 / 250 }} viewBox="0 0 350 250"
    >
      <Rect x={40} y={176} width={270} height={50} rx={8} fill={light.blue} />
      <Rect x={58} y={186} width={252} height={30} fill={art.page} />
      <Path d="M58 196H310M58 206H310" stroke={art.lines} strokeWidth={2} />
      <Rect x={64} y={120} width={230} height={52} rx={8} fill={fixed.onSun} />
      <Rect x={64} y={130} width={212} height={32} fill={art.page} />
      <Path d="M64 141H276M64 152H276" stroke={art.lines} strokeWidth={2} />
      <Rect x={52} y={68} width={250} height={48} rx={8} fill={art.cover} />
      <Rect x={70} y={78} width={232} height={28} fill={art.page} />
      <Path d="M70 87H302M70 97H302" stroke={art.lines} strokeWidth={2} />
      <Path d="M232 78H256V152L244 141L232 152Z" fill={fixed.bookmark} />
    </Svg>
  );
}
