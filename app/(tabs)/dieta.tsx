import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { DietSummary } from '../../src/components/DietBars';
import { colors } from '../../src/components/theme';
import { Banner, Body, Button, Card, Chip, Divider, IconButton, LinkRow, Muted, Row, Screen } from '../../src/components/ui';
import type { SqlDb } from '../../src/db/sql';
import { formatDisplayDate, todayInBogota } from '../../src/domain/dates';
import {
  canAddServing,
  classifyRecipes,
  dayTotals,
  describeMacros,
  describeServings,
  dietProgress,
  entryMacros,
  formatInt,
  MEAL_SLOTS,
  mealSlotLabel,
  recipeFit,
  SERVING_STEP,
  sortEntries,
  type DietScenario,
  type MealEntry,
  type MealSlot,
  type RecipeFit,
} from '../../src/domain/diet';
import { errorMessage, useDbData } from '../../src/hooks/useDbData';
import {
  addMealEntry,
  deleteMealEntry,
  getDietScenario,
  listRecipes,
  loadDietTargets,
  loadMealEntries,
  setDietScenario,
  setMealEntryServings,
} from '../../src/repositories/dietRepository';

async function loadDiet(db: SqlDb) {
  const date = todayInBogota();
  const [recipes, entries, targets, scenario] = await Promise.all([
    listRecipes(db),
    loadMealEntries(db, date),
    loadDietTargets(db),
    getDietScenario(db),
  ]);
  return { date, recipes, entries, targets, scenario };
}

export default function DietaScreen() {
  const { db, data, error, reload } = useDbData(loadDiet);
  const [filter, setFilter] = useState<MealSlot | null>(null);
  const [showBlocked, setShowBlocked] = useState(false);
  const [busy, setBusy] = useState(false);

  if (error) {
    return (
      <Screen>
        <Banner tone="alerta">No se pudo cargar la dieta: {error}</Banner>
      </Screen>
    );
  }
  if (!data) return <Screen>{null}</Screen>;

  const { date, recipes, entries, targets, scenario } = data;
  const target = targets[scenario];
  const totals = dayTotals(entries);
  const visibleRecipes = filter ? recipes.filter((r) => r.meal === filter) : recipes;
  const { available, blocked } = classifyRecipes(visibleRecipes, totals, target);

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await reload();
    } catch (e) {
      Alert.alert('No se pudo guardar', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const changeScenario = (next: DietScenario) => void run(() => setDietScenario(db, next));

  const add = (fit: RecipeFit) => {
    // Se vuelve a revisar con los datos actuales por si se tocó dos veces.
    if (!recipeFit(fit.recipe, totals, target).fits) return;
    void run(() => addMealEntry(db, date, fit.recipe));
  };

  const changeServings = (entry: MealEntry, delta: number) =>
    void run(() => setMealEntryServings(db, entry.id, entry.servings + delta));

  const confirmDelete = (entry: MealEntry) => {
    Alert.alert('Quitar comida', `¿Quitar «${entry.name}» de hoy?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Quitar', style: 'destructive', onPress: () => void run(() => deleteMealEntry(db, entry.id)) },
    ]);
  };

  const openRecipe = (id: number | 'nueva') =>
    router.push({
      pathname: '/receta/[id]',
      params: id === 'nueva' && filter ? { id, meal: filter } : { id: String(id) },
    });

  return (
    <View style={{ flex: 1 }}>
      <DietSummary bars={dietProgress(totals, target)} scenario={scenario} onScenario={changeScenario} />
      <Screen>
        <Card title={`Hoy · ${formatDisplayDate(date)}`}>
          {entries.length === 0 ? <Muted>Agrega comidas desde tus recetas: las barras se van llenando.</Muted> : null}
          {sortEntries(entries).map((entry, i) => (
            <View key={entry.id} style={{ gap: 4 }}>
              {i > 0 ? <Divider /> : null}
              <Row>
                <View style={{ flex: 1 }}>
                  <Body bold>{entry.name}</Body>
                  <Muted>
                    {mealSlotLabel(entry.meal)} · {describeServings(entry.servings)}
                  </Muted>
                  <Muted>{describeMacros(entryMacros(entry))}</Muted>
                </View>
                <IconButton
                  icon="remove"
                  label="Media porción menos"
                  disabled={busy || entry.servings <= SERVING_STEP}
                  onPress={() => changeServings(entry, -SERVING_STEP)}
                />
                <IconButton
                  icon="add"
                  label="Media porción más"
                  disabled={busy || !canAddServing(entry, totals, target)}
                  onPress={() => changeServings(entry, SERVING_STEP)}
                />
                <IconButton
                  icon="trash-outline"
                  label={`Quitar ${entry.name}`}
                  color={colors.dangerText}
                  onPress={() => confirmDelete(entry)}
                />
              </Row>
            </View>
          ))}
        </Card>

        <Card title="Recetas" right={<Button label="Nueva" onPress={() => openRecipe('nueva')} />}>
          <Row wrap>
            <Chip label="Todas" selected={filter === null} onPress={() => setFilter(null)} />
            {MEAL_SLOTS.map((s) => (
              <Chip key={s.value} label={s.label} selected={filter === s.value} onPress={() => setFilter(s.value)} />
            ))}
          </Row>
          <Muted>Las kcal mandan: lo que ya no cabe hoy se bloquea. Los macros son solo una guía.</Muted>

          {recipes.length === 0 ? (
            <Banner tone="info">Todavía no tienes recetas. Crea la primera con «Nueva».</Banner>
          ) : visibleRecipes.length === 0 ? (
            <Muted>No hay recetas de {filter ? mealSlotLabel(filter).toLowerCase() : 'este tipo'}.</Muted>
          ) : null}

          {available.map((fit) => (
            <RecipeRow key={fit.recipe.id} fit={fit} onOpen={() => openRecipe(fit.recipe.id)} onAdd={() => add(fit)} disabled={busy} />
          ))}

          {visibleRecipes.length > 0 && available.length === 0 ? (
            <Banner tone="aviso">
              {totals.kcal >= target.kcal
                ? 'Ya llegaste a las kcal de hoy.'
                : `Te quedan ${formatInt(target.kcal - totals.kcal)} kcal y ninguna receta cabe.`}
            </Banner>
          ) : null}

          {blocked.length > 0 ? (
            <>
              <Divider />
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowBlocked((v) => !v)}
                style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6 }, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="lock-closed-outline" size={16} color={colors.muted} />
                <Body>No caben hoy ({blocked.length})</Body>
                <View style={{ flex: 1 }} />
                <Ionicons name={showBlocked ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </Pressable>
              {showBlocked
                ? blocked.map((fit) => (
                    <RecipeRow key={fit.recipe.id} fit={fit} onOpen={() => openRecipe(fit.recipe.id)} />
                  ))
                : null}
            </>
          ) : null}
        </Card>

        <LinkRow
          title="Objetivos por escenario"
          subtitle="Kcal y macros de déficit, mantenimiento y volumen"
          onPress={() => router.push('/dieta-objetivos')}
        />
      </Screen>
    </View>
  );
}

function RecipeRow({
  fit,
  onOpen,
  onAdd,
  disabled,
}: {
  fit: RecipeFit;
  onOpen: () => void;
  onAdd?: () => void;
  disabled?: boolean;
}) {
  const { recipe } = fit;
  return (
    <Row style={!fit.fits ? { opacity: 0.55 } : undefined}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Abre la receta"
        onPress={onOpen}
        style={({ pressed }) => [{ flex: 1, gap: 2, paddingVertical: 4 }, pressed && { opacity: 0.6 }]}
      >
        <Body bold>{recipe.name}</Body>
        <Muted>
          {mealSlotLabel(recipe.meal)} · {describeMacros(recipe)}
        </Muted>
        {!fit.fits ? (
          <Text style={{ fontSize: 14, color: colors.dangerText }}>No cabe: te pasas {formatInt(fit.overKcal)} kcal</Text>
        ) : fit.macroWarnings.length > 0 ? (
          <Muted>Ojo: {fit.macroWarnings.join(', ')}</Muted>
        ) : null}
      </Pressable>
      {onAdd ? (
        <IconButton icon="add-circle" label={`Agregar ${recipe.name}`} color={colors.primary} disabled={disabled} onPress={onAdd} />
      ) : (
        <Ionicons name="lock-closed" size={18} color={colors.muted} accessibilityLabel="No cabe" />
      )}
    </Row>
  );
}
