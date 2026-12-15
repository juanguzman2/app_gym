import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';

import { Banner, Button, Card, Chip, Field, Label, Muted, Row, Screen } from '../../src/components/ui';
import type { SqlDb } from '../../src/db/sql';
import {
  formatInt,
  kcalFromMacros,
  macroKcalMismatch,
  MEAL_SLOTS,
  recipeToForm,
  validateDietTargetForm,
  validateRecipeForm,
  type MealSlot,
  type Recipe,
  type RecipeForm,
} from '../../src/domain/diet';
import { errorMessage, useDbData } from '../../src/hooks/useDbData';
import { createRecipe, deleteRecipe, getRecipe, updateRecipe } from '../../src/repositories/dietRepository';

/** `id` = "nueva" para crear; `meal` opcional para preseleccionar la comida. */
export default function RecetaScreen() {
  const params = useLocalSearchParams<{ id: string; meal?: string }>();
  const isNew = params.id === 'nueva';
  const recipeId = isNew ? null : Number(params.id);

  const load = useCallback(
    async (db: SqlDb) => ({ recipe: recipeId === null ? null : await getRecipe(db, recipeId) }),
    [recipeId],
  );
  const { db, data, error } = useDbData(load);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">{error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;
  if (!isNew && !data.recipe) {
    return (
      <Screen>
        <Banner tone="alerta">No encontré esta receta.</Banner>
      </Screen>
    );
  }

  const initialMeal = MEAL_SLOTS.find((s) => s.value === params.meal)?.value ?? null;
  return (
    <RecipeEditor
      // key: el formulario arranca de nuevo si cambia la receta
      key={data.recipe?.id ?? 'nueva'}
      recipe={data.recipe}
      initialMeal={initialMeal}
      onSave={async (input) => {
        if (data.recipe) await updateRecipe(db, data.recipe.id, input);
        else await createRecipe(db, input);
        router.back();
      }}
      onDelete={
        data.recipe
          ? async () => {
              await deleteRecipe(db, data.recipe!.id);
              router.back();
            }
          : undefined
      }
    />
  );
}

function RecipeEditor({
  recipe,
  initialMeal,
  onSave,
  onDelete,
}: {
  recipe: Recipe | null;
  initialMeal: MealSlot | null;
  onSave: (input: Parameters<typeof createRecipe>[1]) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [form, setForm] = useState<RecipeForm>(() =>
    recipe
      ? recipeToForm(recipe)
      : { name: '', meal: initialMeal, kcal: '', proteinG: '', carbsG: '', fatG: '', notes: '' },
  );
  const [saving, setSaving] = useState(false);
  const update = (patch: Partial<RecipeForm>) => setForm((f) => ({ ...f, ...patch }));

  const macros = validateDietTargetForm(form);
  const mismatch = macros.ok ? macroKcalMismatch(macros.value) : null;

  const save = async () => {
    const result = validateRecipeForm(form);
    if (!result.ok) {
      Alert.alert('Revisa la receta', result.error);
      return;
    }
    setSaving(true);
    try {
      await onSave(result.value);
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!onDelete || !recipe) return;
    Alert.alert('Borrar receta', `¿Borrar «${recipe.name}»? Los días en que ya la comiste no cambian.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () => void onDelete().catch((e: unknown) => Alert.alert('No se pudo borrar', errorMessage(e))),
      },
    ]);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: recipe ? recipe.name : 'Nueva receta' }} />
      <Card>
        <Field label="Nombre" value={form.name} onChangeText={(name) => update({ name })} placeholder="Ej. Arepa con huevo" />

        <View style={{ gap: 4 }}>
          <Label>Comida</Label>
          <Row wrap>
            {MEAL_SLOTS.map((s) => (
              <Chip key={s.value} label={s.label} selected={form.meal === s.value} onPress={() => update({ meal: s.value })} />
            ))}
          </Row>
        </View>

        <Muted>Valores por porción.</Muted>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field label="Kcal" value={form.kcal} onChangeText={(kcal) => update({ kcal })} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <Field
            label="Proteína (g)"
            value={form.proteinG}
            onChangeText={(proteinG) => update({ proteinG })}
            keyboardType="decimal-pad"
            style={{ flex: 1 }}
          />
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field
            label="Carbohidratos (g)"
            value={form.carbsG}
            onChangeText={(carbsG) => update({ carbsG })}
            keyboardType="decimal-pad"
            style={{ flex: 1 }}
          />
          <Field label="Grasa (g)" value={form.fatG} onChangeText={(fatG) => update({ fatG })} keyboardType="decimal-pad" style={{ flex: 1 }} />
        </Row>
        {macros.ok && !mismatch ? <Muted>Según los macros: {formatInt(kcalFromMacros(macros.value))} kcal.</Muted> : null}
        {mismatch ? <Banner tone="aviso">{mismatch}</Banner> : null}

        <Field
          label="Ingredientes y preparación"
          value={form.notes}
          onChangeText={(notes) => update({ notes })}
          placeholder="Opcional"
          multiline
        />

        <Row>
          <Button label={saving ? 'Guardando…' : 'Guardar'} variant="primary" disabled={saving} onPress={() => void save()} />
          {onDelete ? <Button label="Borrar receta" variant="danger" onPress={confirmDelete} /> : null}
        </Row>
      </Card>
    </Screen>
  );
}
