import { useCallback, useState } from 'react';
import { Alert, Switch, View } from 'react-native';

import { colors } from '../src/components/theme';
import { RestAlertsCard } from '../src/components/RestAlertsCard';
import { Banner, Body, Button, Card, Field, Muted, Row, Screen } from '../src/components/ui';
import { APP_VERSION } from '../src/appInfo';
import { getSchemaVersion } from '../src/db/database';
import type { SqlDb } from '../src/db/sql';
import { EQUIPMENT_OPTIONS, validateLoadIncrement } from '../src/domain/forms';
import { formatKg } from '../src/domain/format';
import type { Equipment } from '../src/domain/types';
import { errorMessage, useDbData } from '../src/hooks/useDbData';
import { getLoadIncrements, setLoadIncrement } from '../src/repositories/exerciseRepository';
import { getPhysioOkCalves, setPhysioOkCalves } from '../src/repositories/settingsRepository';

const LOADED_EQUIPMENT = EQUIPMENT_OPTIONS.filter((e) => e.value !== 'peso_corporal');

export default function AjustesScreen() {
  const load = useCallback(async (db: SqlDb) => {
    const [physioOk, increments, schemaVersion] = await Promise.all([
      getPhysioOkCalves(db),
      getLoadIncrements(db),
      getSchemaVersion(db),
    ]);
    return { physioOk, increments, schemaVersion };
  }, []);
  const { db, data, error, reload } = useDbData(load);
  const [drafts, setDrafts] = useState<Partial<Record<Equipment, string>>>({});
  const [saving, setSaving] = useState(false);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">{error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;

  const togglePhysio = async (value: boolean) => {
    try {
      await setPhysioOkCalves(db, value);
      await reload();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    }
  };

  const saveIncrements = async () => {
    const changes: [Equipment, number][] = [];
    for (const { value: equipment, label } of LOADED_EQUIPMENT) {
      const text = drafts[equipment];
      if (text === undefined) continue;
      const result = validateLoadIncrement(text, label);
      if (!result.ok) {
        Alert.alert('Revisa los incrementos', result.error);
        return;
      }
      if (result.value !== data.increments[equipment]) changes.push([equipment, result.value]);
    }
    setSaving(true);
    try {
      let updated = 0;
      for (const [equipment, kg] of changes) updated += await setLoadIncrement(db, equipment, kg);
      setDrafts({});
      await reload();
      Alert.alert(
        'Guardado',
        changes.length === 0
          ? 'No había cambios.'
          : `Se actualizaron ${updated} ${updated === 1 ? 'ejercicio' : 'ejercicios'} que usaban el valor anterior.`,
      );
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Card title="Gemelos">
        <Row>
          <View style={{ flex: 1 }}>
            <Body>El fisio dio el visto bueno</Body>
            <Muted>Sin esto no hay gemelos de especialización y los gemelos del lower se quedan como en la rutina base.</Muted>
          </View>
          <Switch
            value={data.physioOk}
            onValueChange={(v) => void togglePhysio(v)}
            trackColor={{ true: colors.primary }}
          />
        </Row>
      </Card>

      <RestAlertsCard />

      <Card title="Incremento de carga por equipo">
        <Muted>
          Cuánto sube el peso cuando la app te sugiere subir. Al cambiarlo se actualizan los ejercicios de ese equipo
          que tenían el valor anterior; los que ajustaste a mano se quedan igual.
        </Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {LOADED_EQUIPMENT.map(({ value, label }) => (
            <Field
              key={value}
              label={`${label} (kg)`}
              value={drafts[value] ?? formatKg(data.increments[value])}
              onChangeText={(text) => setDrafts((d) => ({ ...d, [value]: text }))}
              keyboardType="decimal-pad"
              style={{ flexBasis: '46%', flexGrow: 1 }}
            />
          ))}
        </View>
        <Button
          label={saving ? 'Guardando…' : 'Guardar incrementos'}
          variant="primary"
          disabled={saving}
          onPress={() => void saveIncrements()}
        />
      </Card>

      <Banner tone="info">Próximamente: hora del recordatorio de medición y respaldo (exportar/importar).</Banner>
      <Muted>
        Gym v{APP_VERSION} · base de datos v{data.schemaVersion}
      </Muted>
    </Screen>
  );
}
