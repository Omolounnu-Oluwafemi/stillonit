import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { size, type } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

export default function TabLayout() {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.mute,
        tabBarStyle: { backgroundColor: colors.app, borderTopColor: colors.line, height: size.tabBar + bottom, paddingTop: 6 },
        tabBarLabelStyle: type.tab,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Today', tabBarIcon: ({ color }) => <Icon name="today" color={color} /> }}
      />
      <Tabs.Screen
        name="plan"
        options={{ title: 'Plan', tabBarIcon: ({ color }) => <Icon name="plan" color={color} /> }}
      />
      <Tabs.Screen
        name="group"
        options={{
          title: 'Group',
          tabBarIcon: ({ color }) => <Icon name="group" color={color} />,
          href: null, // Hidden until step 8. Delete this line to show the tab.
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progress', tabBarIcon: ({ color }) => <Icon name="progress" color={color} /> }}
      />
    </Tabs>
  );
}
