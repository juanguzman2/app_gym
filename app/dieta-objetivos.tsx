import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Banner, Button, Card, Field, Muted, Row, Screen } from '../src/components/ui';
import {
  DEFAULT_DIET_KCAL,
  DEFAULT_MACRO_SPLIT,
  defaultMacrosForKcal,
  DIET_SCENARIOS,
  formatInt,
  kcalFromMacros,
  macrosToForm,
  parseKcal,
  validateDietTargetForm,
  type DietScenario,
  type DietTargets,
  type MacroForm,
  type Macros,
} from '../src/domain/diet';
import { formatKg } from '../src/domain/format';
import { errorMessage, useDbData } from '../src/hooks/useDbData';
import { loadDietTargets, setDietTarget } from '../src/repositories/dietRepository';

const SPLIT_LABEL = `${DEFAULT_MACRO_SPLIT.protein * 100} % proteína, ${DEFAULT_MACRO_SPLIT.carbs * 100} % carbohidratos y ${DEFAULT_MACRO_SPLIT.fat * 100} % grasa`;

const DEFAULTS_LABEL = `mantenimiento ${formatInt(DEFAULT_DIET_KCAL.mantenimiento)} kcal, déficit ${formatInt(DEFAULT_DIET_KCAL.deficit)}, volumen ${formatInt(DEFAULT_DIET_KCAL.volumen)}`;

export default function DietaObjetivosScreen() {
  const { db, data, error } = useDbData(loadDietTargets);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">{error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;
  return (
    <TargetsEditor
      targets={data}
      onSave={async (values) => {
        for (const [scenario, macros] of Object.entries(values) as [DietScenario, Macros][]) {
          await setDietTarget(db, scenario, macros);
        }
        router.back();
      }}
    />
  );
}

function TargetsEditor({
  targets,
  onSave,
}: {
  targets: DietTargets;
  onSave: (values: Record<DietScenario, Macros>) => Promise<void>;
}) {
  const [forms, setForms] = useState<Record<DietScenario, MacroForm>>(() => ({
    deficit: macrosToForm(targets.deficit),
    mantenimiento: macrosToForm(targets.mantenimiento),
    volumen: macrosToForm(targets.volumen),
  }));
  const [saving, setSaving] = useState(false);

  const update = (scenario: DietScenario, patch: Partial<MacroForm>) =>
    setForms((f) => ({ ...f, [scenario]: { ...f[scenario], ...patch } }));

  const split = (scenario: DietScenario) => {
    const kcal = parseKcal(forms[scenario].kcal);
    if (kcal === null || kcal <= 0) {
      Alert.alert('Primero las kcal', 'Escribe las kcal de este escenario para repartir los macros.');
      return;
    }
    const grams = defaultMacrosForKcal(kcal);
    update(scenario, {
      proteinG: formatKg(grams.proteinG),
      carbsG: formatKg(grams.carbsG),
      fatG: formatKg(grams.fatG),
    });
  };

  const save = async () => {
    const values = {} as Record<DietScenario, Macros>;
    for (const { value, label } of DIET_SCENARIOS) {
      const result = validateDietTargetForm(forms[value]);
      if (!result.ok) {
        Alert.alert(`Revisa ${label.toLowerCase()}`, result.error);
        return;
      }
      values[value] = result.value;
    }
    setSaving(true);
    try {
      await onSave(values);
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Muted>
        Los valores iniciales son un punto de partida ({DEFAULTS_LABEL}): pon los tuyos. Las kcal bloquean recetas;
        los macros son una guía. «Repartir macros» los calcula desde las kcal con {SPLIT_LABEL}.
      </Muted>
      {DIET_SCENARIOS.map(({ value, label }) => {
        const form = forms[value];
        const parsed = validateDietTargetForm(form);
        return (
          <Card key={value} title={label}>
            <Field
              label={`Kcal (${label.toLowerCase()})`}
              value={form.kcal}
              onChangeText={(kcal) => update(value, { kcal })}
              keyboardType="decimal-pad"
            />
            <Row style={{ alignItems: 'flex-start' }}>
              <Field
                label="Proteína (g)"
                value={form.proteinG}
                onChangeText={(proteinG) => update(value, { proteinG })}
                keyboardType="decimal-pad"
                style={{ flex: 1 }}
              />
              <Field
                label="Carbos (g)"
                value={form.carbsG}
                onChangeText={(carbsG) => update(value, { carbsG })}
                keyboardType="decimal-pad"
                style={{ flex: 1 }}
              />
              <Field
                label="Grasa (g)"
                value={form.fatG}
                onChangeText={(fatG) => update(value, { fatG })}
                keyboardType="decimal-pad"
                style={{ flex: 1 }}
              />
            </Row>
            {parsed.ok ? <Muted>Los macros suman {formatInt(kcalFromMacros(parsed.value))} kcal.</Muted> : null}
            <Button label="Repartir macros desde las kcal" onPress={() => split(value)} />
          </Card>
        );
      })}
      <Button label={saving ? 'Guardando…' : 'Guardar objetivos'} variant="primary" disabled={saving} onPress={() => void save()} />
    </Screen>
  );
}
