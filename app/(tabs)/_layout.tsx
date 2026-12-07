import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { CalendarClock, History, House, Settings, Wallet } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fr } from '@/i18n/fr';
import { Fab } from '@/ui/components/Fab';
import { TabBar } from '@/ui/components/TabBar';
import { sizes, spacing } from '@/ui/theme';

const tabs = [
  { name: 'index', title: fr.tabs.home, icon: House },
  { name: 'history', title: fr.tabs.history, icon: History },
  { name: 'budget', title: fr.tabs.budget, icon: Wallet },
  { name: 'upcoming', title: fr.tabs.upcoming, icon: CalendarClock },
  { name: 'settings', title: fr.tabs.settings, icon: Settings },
] as const;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
        {tabs.map(({ name, title, icon: Icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ color, size }) => <Icon color={color} size={size} />,
            }}
          />
        ))}
      </Tabs>
      {/* A sibling of the navigator, not a child of the tab bar: Android ignores touches
          outside a parent's bounds. */}
      <Fab
        accessibilityLabel={fr.actions.addTransaction}
        onPress={() => router.push('/transaction/new')}
        style={[styles.fab, { bottom: sizes.tabBarHeight + insets.bottom + spacing.lg }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fab: { position: 'absolute', right: spacing.lg },
});
