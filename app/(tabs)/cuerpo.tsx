import { useState } from 'react';
import { Alert, View } from 'react-native';

import { colors } from '../../src/components/theme';
import { Banner, Body, Button, Card, DateField, Divider, Field, IconButton, Muted, Row, Screen } from '../../src/components/ui';
import { formatDisplayDate, todayInBogota } from '../../src/domain/dates';
import {
  describeMeasurement,
  emptyMeasurementForm,
  MEASUREMENT_FIELDS,
  validateMeasurementForm,
  type MeasurementForm,
} from '../../src/domain/forms';
import { nextMeasurementDate } from '../../src/domain/measurements';
import type { IsoDate } from '../../src/domain/types';
import { errorMessage, useDbData } from '../../src/hooks/useDbData';
import {
  addMeasurement,
  deleteMeasurement,
  listMeasurements,
  type StoredMeasurement,
} from '../../src/repositories/measurementRepository';

export default function CuerpoScreen() {
  const { db, data: history, error, reload } = useDbData(listMeasurements);
  const today = todayInBogota();
  const next = nextMeasurementDate(today);

  const [date, setDate] = useState<IsoDate | null>(today);
  const [form, setForm] = useState<MeasurementForm>(emptyMeasurementForm);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const result = validateMeasurementForm(date, form);
    if (!result.ok) {
      Alert.alert('Revisa las medidas', result.error);
      return;
    }
    setSaving(true);
    try {
      await addMeasurement(db, result.value);
      setForm(emptyMeasurementForm());
      await reload();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (m: StoredMeasurement) => {
    Alert.alert('Borrar medición', `¿Borrar la medición del ${formatDisplayDate(m.date)}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () =>
          void deleteMeasurement(db, m.id)
            .then(reload)
            .catch((e: unknown) => Alert.alert('No se pudo borrar', errorMessage(e))),
      },
    ]);
  };

  return (
    <Screen>
      <Card title="Próxima medición">
        <Body bold>
          {next === today
            ? 'Hoy toca medición'
            : next
              ? `Sábado ${formatDisplayDate(next)}`
              : 'No hay más mediciones programadas'}
        </Body>
        <Muted>En ayunas, antes de entrenar. Cinta en el punto más ancho, brazo relajado colgando.</Muted>
      </Card>

      <Card title="Registrar">
        <DateField label="Fecha" value={date} onChange={setDate} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {MEASUREMENT_FIELDS.map((f) => (
            <Field
              key={f.key}
              label={`${f.label} (${f.unit})`}
              value={form[f.key]}
              onChangeText={(text) => setForm((prev) => ({ ...prev, [f.key]: text }))}
              keyboardType="decimal-pad"
              style={{ flexBasis: '46%', flexGrow: 1 }}
            />
          ))}
        </View>
        <Muted>Todo es opcional; llena lo que hayas medido.</Muted>
        <Button label={saving ? 'Guardando…' : 'Guardar medición'} variant="primary" disabled={saving} onPress={() => void save()} />
      </Card>

      <Card title="Historial">
        {error ? <Banner tone="alerta">{error}</Banner> : null}
        {history?.length === 0 ? <Muted>Todavía no hay mediciones.</Muted> : null}
        {history?.map((m, i) => (
          <View key={m.id} style={{ gap: 4 }}>
            {i > 0 ? <Divider /> : null}
            <Row>
              <View style={{ flex: 1 }}>
                <Body bold>
                  {formatDisplayDate(m.date)}
                  {m.source === 'bascula_import' ? ' · báscula' : ''}
                </Body>
                <Muted>{describeMeasurement(m)}</Muted>
              </View>
              <IconButton icon="trash-outline" label="Borrar medición" color={colors.dangerText} onPress={() => confirmDelete(m)} />
            </Row>
          </View>
        ))}
      </Card>

      <Banner tone="info">Próximamente: gráficas con las marcas de cada bloque e importación desde la báscula.</Banner>
    </Screen>
  );
}
