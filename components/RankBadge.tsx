import Svg, { Rect } from 'react-native-svg';
import { art, fixed, light, size as sizes } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

// From the bottom book up. Each rank adds one.
const BOOKS = [
  { x: 10, width: 32 }, { x: 13, width: 28 }, { x: 9, width: 31 }, { x: 14, width: 27 },
  { x: 11, width: 30 }, { x: 15, width: 25 }, { x: 12, width: 28 },
];
const COLOURS = [light.sun, art.page, art.cover];

/** Lower books as the pile grows, so it always stays in the middle of the badge. */
function pile(count: number) {
  const step = count <= 4 ? 8 : 36 / count;
  const height = step - 1;
  return { height, step, bottom: 26 + (count * step - 1) / 2 - height };
}

/** One book for Starter, seven for Librarian. Grey until the rank is reached. */
export function RankBadge({ rank, size = sizes.badge, locked = false }: { rank: number; size?: number; locked?: boolean }) {
  const colors = useColors();
  const { height, step, bottom } = pile(rank + 1);
  return (
    <Svg width={size} height={size} viewBox="0 0 52 52" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width={52} height={52} rx={16} fill={locked ? colors.line : fixed.badge} />
      {BOOKS.slice(0, rank + 1).map((book, i) => (
        <Rect key={i} {...book} y={bottom - i * step} height={height} rx={1.5} fill={locked ? colors.field : COLOURS[i % COLOURS.length]} />
      ))}
    </Svg>
  );
}
