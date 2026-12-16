import { Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { colors } from '../src/components/theme';
import { DATABASE_NAME, migrateDbIfNeeded } from '../src/db/database';
import { configureRestAlarm } from '../src/notifications/restAlarm';

// Con la app abierta, los avisos del descanso también se muestran y suenan.
configureRestAlarm();

async function initDatabase(db: SQLiteDatabase) {
  await migrateDbIfNeeded(db);
}

function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <Suspense fallback={<Loading />}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase} useSuspense>
        <StatusBar style="dark" />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="ajustes" options={{ title: 'Ajustes' }} />
          <Stack.Screen name="plantilla/[id]" options={{ title: 'Plantilla' }} />
          <Stack.Screen name="elegir-ejercicio" options={{ title: 'Ejercicios' }} />
          <Stack.Screen name="ejercicio/[id]" options={{ title: 'Ejercicio' }} />
          <Stack.Screen name="receta/[id]" options={{ title: 'Receta' }} />
          <Stack.Screen name="dieta-objetivos" options={{ title: 'Objetivos de dieta' }} />
        </Stack>
      </SQLiteProvider>
    </Suspense>
  );
}
