import { useState } from 'react';
import { Alert, View } from 'react-native';

import {
  emptyExerciseForm,
  EQUIPMENT_OPTIONS,
  exerciseToForm,
  HOME_OK_OPTIONS,
  validateExerciseForm,
  type ExerciseForm as ExerciseFormValues,
  type ExerciseInput,
} from '../domain/forms';
import { formatKg } from '../domain/format';
import { MUSCLE_OPTIONS } from '../domain/muscles';
import type { Exercise, Muscle } from '../domain/types';
import { errorMessage } from '../hooks/useDbData';
import type { LoadIncrements } from '../repositories/exerciseRepository';
import { Button, Chip, Field, Label, Muted, Row } from './ui';

export function ExerciseForm({
  initial,
  defaultMuscle,
  increments,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Exercise;
  defaultMuscle?: Muscle | null;
  increments: LoadIncrements;
  submitLabel: string;
  onSubmit: (input: ExerciseInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState<ExerciseFormValues>(() =>
    initial ? exerciseToForm(initial) : emptyExerciseForm(defaultMuscle ?? null),
  );
  const [saving, setSaving] = useState(false);
  const update = (patch: Partial<ExerciseFormValues>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async () => {
    const result = validateExerciseForm(form);
    if (!result.ok) {
      Alert.alert('Revisa el ejercicio', result.error);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(result.value);
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <Field label="Nombre" value={form.name} onChangeText={(name) => update({ name })} placeholder="Ej. Press banca" />

      <View style={{ gap: 4 }}>
        <Label>Músculo</Label>
        <Row wrap>
          {MUSCLE_OPTIONS.map((m) => (
            <Chip key={m.value} label={m.label} selected={form.muscle === m.value} onPress={() => update({ muscle: m.value })} />
          ))}
        </Row>
        <Muted>
          La elevación lateral va en «Hombro lateral» y el press en «Hombro»: así cada bloque sabe qué quitar del
          upper/lower.
        </Muted>
      </View>

      <View style={{ gap: 4 }}>
        <Label>Equipo</Label>
        <Row wrap>
          {EQUIPMENT_OPTIONS.map((e) => (
            <Chip
              key={e.value}
              label={e.label}
              selected={form.equipment === e.value}
              onPress={() => update({ equipment: e.value, loadIncrementKg: formatKg(increments[e.value]) })}
            />
          ))}
        </Row>
      </View>

      <View style={{ gap: 4 }}>
        <Label>¿Es compuesto?</Label>
        <Row wrap>
          <Chip label="Sí" selected={form.isCompound === true} onPress={() => update({ isCompound: true })} />
          <Chip label="No" selected={form.isCompound === false} onPress={() => update({ isCompound: false })} />
        </Row>
        <Muted>En los bloques de especialización los compuestos restan 1 serie; los aislamientos quedan igual.</Muted>
      </View>

      <View style={{ gap: 4 }}>
        <Label>¿Se puede en casa con mancuernas?</Label>
        <Row wrap>
          {HOME_OK_OPTIONS.map((o) => (
            <Chip key={o.value} label={o.label} selected={form.homeOk === o.value} onPress={() => update({ homeOk: o.value })} />
          ))}
        </Row>
        <Muted>Con «Hoy entreno en casa», la rotación salta a los que se pueden hacer en casa.</Muted>
      </View>

      <Row style={{ alignItems: 'flex-start' }}>
        <Field
          label="Reps mín."
          value={form.repMin}
          onChangeText={(repMin) => update({ repMin })}
          keyboardType="number-pad"
          style={{ flex: 1 }}
        />
        <Field
          label="Reps máx."
          value={form.repMax}
          onChangeText={(repMax) => update({ repMax })}
          keyboardType="number-pad"
          style={{ flex: 1 }}
        />
        {form.equipment !== 'peso_corporal' ? (
          <Field
            label="Subir de a (kg)"
            value={form.loadIncrementKg}
            onChangeText={(loadIncrementKg) => update({ loadIncrementKg })}
            keyboardType="decimal-pad"
            style={{ flex: 1 }}
          />
        ) : null}
      </Row>
      <Muted>Deja las reps vacías si es «al fallo técnico».</Muted>

      <Field
        label="Nota de técnica"
        value={form.techniqueNote}
        onChangeText={(techniqueNote) => update({ techniqueNote })}
        placeholder="Opcional"
        multiline
      />

      <Row>
        <Button label={saving ? 'Guardando…' : submitLabel} variant="primary" disabled={saving} onPress={() => void submit()} />
        {onCancel ? <Button label="Cancelar" onPress={onCancel} /> : null}
      </Row>
    </View>
  );
}
