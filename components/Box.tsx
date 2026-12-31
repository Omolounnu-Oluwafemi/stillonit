import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, size, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

/** A grey box. `alert` adds a red edge, for a choice the reader should make. */
export function Box({ children, alert = false }: { children: ReactNode; alert?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.box, { backgroundColor: colors.soft, borderColor: alert ? colors.red : colors.soft }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.box, borderWidth: size.outline, padding: space.box - size.outline, gap: 10 },
});
