import { Tabs } from 'expo-router';
import { TabIcon } from '@/components/TabIcon';
import { type } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

export default function TabLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.mute,
        tabBarStyle: { backgroundColor: colors.app, borderTopColor: colors.line },
        tabBarLabelStyle: { ...type.small, fontFamily: type.button.fontFamily },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Today', tabBarIcon: ({ color }) => <TabIcon name="today" color={color} /> }}
      />
      <Tabs.Screen
        name="plan"
        options={{ title: 'Plan', tabBarIcon: ({ color }) => <TabIcon name="plan" color={color} /> }}
      />
      <Tabs.Screen
        name="group"
        options={{
          title: 'Group',
          tabBarIcon: ({ color }) => <TabIcon name="group" color={color} />,
          href: null, // Hidden until step 8. Delete this line to show the tab.
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progress', tabBarIcon: ({ color }) => <TabIcon name="progress" color={color} /> }}
      />
    </Tabs>
  );
}
