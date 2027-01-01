import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fixed, radius, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Txt } from './Txt';

type Props = {
  /** A title, a big number with its unit, or both. */
  title?: string;
  number?: string;
  unit?: string;
  /** Slightly bigger title, for finishing the book. */
  finish?: boolean;
  /** Slightly smaller number, for a range such as 6–7. */
  compact?: boolean;
  line?: string;
  bookmark?: boolean;
  /** A dark button. */
  children?: ReactNode;
};

/** The yellow card. */
export function GoalCard({ title, finish = false, number, unit, compact = false, line, bookmark = true, children }: Props) {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.sun }]}>
      {bookmark && (
        <Svg width={28} height={60} viewBox="0 0 28 60" style={styles.bookmark}>
          <Path d="M0 0H28V60L14 47L0 60Z" fill={fixed.bookmark} />
        </Svg>
      )}
      {title !== undefined && (
        <Txt kind={finish ? 'finishTitle' : 'cardTitle'} color="onSun" accessibilityRole="header" style={[bookmark && styles.besideBookmark, number !== undefined && styles.above]}>{title}</Txt>
      )}
      {number !== undefined && (
        <View accessible accessibilityRole="header" accessibilityLabel={`${number} ${unit ?? ''}`} style={styles.row}>
          <Txt kind={compact ? 'cardNumber' : 'hero'} color="onSun">{number}</Txt>
          <Txt kind="cardUnit" color="onSun" style={styles.unit}>{unit}</Txt>
        </View>
      )}
      {line !== undefined && <Txt kind="cardLine" color="onSun" style={styles.line}>{line}</Txt>}
      {children !== undefined && <View style={styles.action}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { 
    borderRadius: radius.card, 
    padding: space.card, 
    paddingTop: 22, 
    overflow: 'hidden' 
  },
  bookmark: { 
    position: 'absolute', 
    right: space.card, 
    top: 0 
  },
  above: { 
    marginBottom: 14 
  },
  besideBookmark: { 
    paddingRight: 40 
  },
  row: { 
    flexDirection: 'row', 
    alignItems: 'baseline', 
    gap: 8 
  },
  unit: { 
    flexShrink: 1 
  },
  line: { 
    marginTop: 12 
  },
  action: { 
    marginTop: space.card 
  },
});
