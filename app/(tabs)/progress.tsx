import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { minTouch } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

/** Only the way into Settings for now. Step 5 fills in the rest. */
export default function Progress() {
  const colors = useColors();
  return (
    <Screen inTabs>
      <View style={styles.top}>
        <Txt kind="title" accessibilityRole="header">Progress</Txt>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Settings"
          onPress={() => router.push('/settings')} style={styles.settings}
        >
          <Icon name="settings" color={colors.ink} size={26} />
        </Pressable>
      </View>
      <Txt color="mute">Your rank, streak and points will show here soon.</Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  settings: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
});
