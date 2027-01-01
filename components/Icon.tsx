import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// Same drawings as the tab bar in docs/screens/html/Main.html, plus a clock, the settings sliders and the PDF from AddBook.
const paths = {
  today: ['M12 6C10 4 7 4 3 4.5V18.5C7 18 10 18 12 20C14 18 17 18 21 18.5V4.5C17 4 14 4 12 6ZM12 6V20'],
  plan: ['M4 6H20V20H4ZM4 10H20M8 3V7M16 3V7'],
  group: [
    'M3 20C3 16 5.5 14 9 14C12.5 14 15 16 15 20M16 14.2C19 14.2 21 16 21 19',
    'M5.5 8A3.5 3.5 0 1 0 12.5 8A3.5 3.5 0 1 0 5.5 8Z',
    'M15.5 4.8A3.3 3.3 0 0 1 15.5 11',
  ],
  progress: ['M5 16H19V20H5ZM7 12H18V16H7ZM6 8H16V12H6Z'],
  clock: ['M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12Z', 'M12 7V12L15.5 14'],
  pdf: ['M6 3H14L19 8V21H6ZM14 3V8H19M12.5 18V12M9.5 14.5L12.5 11.5L15.5 14.5'],
  settings: [
    'M4 7H12M18 7H20M4 17H6M12 17H20',
    'M12 7A3 3 0 1 0 18 7A3 3 0 1 0 12 7Z',
    'M6 17A3 3 0 1 0 12 17A3 3 0 1 0 6 17Z',
  ],
};

/** Only decoration: put a label next to it, or on the button around it. */
export function Icon({ name, color, size = 24 }: { name: keyof typeof paths; color: ColorValue; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {paths[name].map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      ))}
    </Svg>
  );
}
