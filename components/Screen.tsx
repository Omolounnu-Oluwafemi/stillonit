import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { Button } from './Button';
import { Txt } from './Txt';

type Props = {
  children?: ReactNode;
  /** Shows "Back" and a big title at the top. */
  title?: string;
  /** Buttons that stay at the bottom, above the keyboard. */
  footer?: ReactNode;
  /** Yellow instead of the app colour. */
  sunny?: boolean;
  /** Inside the tabs, the tab bar already covers the bottom safe area. */
  inTabs?: boolean;
  /** More space between the parts, for a screen with only a few of them. */
  roomy?: boolean;
};

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Safe areas, scrolling, the keyboard and the page edges, the same on every screen. */
export function Screen({ children, title, footer, sunny = false, inTabs = false, roomy = false }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottom = inTabs ? space.screen : Math.max(insets.bottom, space.screen);
  const top = insets.top + (inTabs ? space.section : space.gap);
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: sunny ? colors.sun : colors.app }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={[styles.content, roomy && styles.roomy, { paddingTop: top, paddingBottom: footer ? space.gap : bottom }]}
      >
        {title !== undefined && (
          <>
            <Button kind="link" title="Back" onPress={goBack} />
            <Txt kind="title" accessibilityRole="header">{title}</Txt>
          </>
        )}
        {children}
      </ScrollView>
      {footer !== undefined && <View style={[styles.footer, { paddingBottom: bottom }]}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.screen, gap: space.gap },
  roomy: { gap: space.section },
  footer: { paddingHorizontal: space.screen, paddingTop: 12, gap: 8 },
});
