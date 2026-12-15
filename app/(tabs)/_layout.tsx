import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { colors } from '../../src/components/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function tabIcon(name: IconName) {
  return ({ focused, size }: { focused: boolean; size: number }) => (
    <Ionicons name={name} color={focused ? colors.primary : colors.muted} size={size} />
  );
}

function SettingsButton() {
  return (
    <Link href="/ajustes" asChild>
      <Pressable accessibilityLabel="Ajustes" hitSlop={12} style={{ marginRight: 16 }}>
        <Ionicons name="settings-outline" size={22} color={colors.text} />
      </Pressable>
    </Link>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        headerRight: () => <SettingsButton />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Hoy', tabBarIcon: tabIcon('today-outline') }} />
      <Tabs.Screen name="entrenar" options={{ title: 'Entrenar', tabBarIcon: tabIcon('barbell-outline') }} />
      <Tabs.Screen name="dieta" options={{ title: 'Dieta', tabBarIcon: tabIcon('nutrition-outline') }} />
      <Tabs.Screen name="programa" options={{ title: 'Programa', tabBarIcon: tabIcon('calendar-outline') }} />
      <Tabs.Screen name="progreso" options={{ title: 'Progreso', tabBarIcon: tabIcon('trending-up-outline') }} />
      <Tabs.Screen name="cuerpo" options={{ title: 'Cuerpo', tabBarIcon: tabIcon('body-outline') }} />
    </Tabs>
  );
}
