import { View } from 'react-native';
import { radius } from '@/theme/theme';

/** Filled from 0 to 1. The words next to it say the same, so screen readers skip it. */
export function ProgressBar({ value, height, track, fill }: { value: number; height: number; track: string; fill: string }) {
  return (
    <View
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ height, borderRadius: radius.pill, backgroundColor: track, overflow: 'hidden' }}
    >
      <View style={{ width: `${value * 100}%`, height, backgroundColor: fill }} />
    </View>
  );
}
