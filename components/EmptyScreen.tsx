import { View } from 'react-native';
import { useColors } from '@/theme/useColors';

/** A blank page in the app colour, until the real screen is built. */
export function EmptyScreen() {
  const colors = useColors();
  return <View style={{ flex: 1, backgroundColor: colors.app }} />;
}
