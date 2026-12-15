import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';

import { colors } from '../src/components/theme';
import { Banner, Body, Card, Muted, Screen } from '../src/components/ui';
import { getPhysioOkCalves, setPhysioOkCalves } from '../src/repositories/settingsRepository';

export default function AjustesScreen() {
  const db = useSQLiteContext();
  const [physioOk, setPhysioOk] = useState<boolean | null>(null);

  useFocusEffect(
    useCallback(() => {
      void getPhysioOkCalves(db).then(setPhysioOk);
    }, [db]),
  );

  const toggle = async (value: boolean) => {
    setPhysioOk(value);
    await setPhysioOkCalves(db, value);
  };

  return (
    <Screen>
      <Card title="Gemelos">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Body>El fisio dio el visto bueno</Body>
            <Muted>Sin esto, los gemelos no aparecen en el plan.</Muted>
          </View>
          <Switch
            value={physioOk ?? false}
            disabled={physioOk === null}
            onValueChange={(v) => void toggle(v)}
            trackColor={{ true: colors.primary }}
          />
        </View>
      </Card>
      <Banner tone="info">
        En construcción: hora del recordatorio de medición, incremento de carga por equipo y
        respaldo (exportar/importar).
      </Banner>
    </Screen>
  );
}
