import { SETTING_KEYS } from '../db/seedData';
import type { SqlDb } from '../db/sql';
import {
  DIET_SCENARIOS,
  MEAL_SLOTS,
  type DietScenario,
  type DietTargets,
  type Macros,
  type MealEntry,
  type MealSlot,
  type Recipe,
  type RecipeInput,
} from '../domain/diet';
import type { IsoDate } from '../domain/types';
import { getSetting, setSetting } from './settingsRepository';

interface MacroRow {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

interface RecipeRow extends MacroRow {
  id: number;
  name: string;
  meal: string;
  notes: string | null;
}

interface MealLogRow extends MacroRow {
  id: number;
  date: string;
  recipe_id: number | null;
  name: string;
  meal: string;
  servings: number;
}

function toMacros(row: MacroRow): Macros {
  return { kcal: row.kcal, proteinG: row.protein_g, carbsG: row.carbs_g, fatG: row.fat_g };
}

function toMealSlot(meal: string): MealSlot {
  return MEAL_SLOTS.some((s) => s.value === meal) ? (meal as MealSlot) : 'snack';
}

function toRecipe(row: RecipeRow): Recipe {
  return { id: row.id, name: row.name, meal: toMealSlot(row.meal), notes: row.notes, ...toMacros(row) };
}

// ---------- Recetas ----------

export async function listRecipes(db: SqlDb): Promise<Recipe[]> {
  const rows = await db.getAllAsync<RecipeRow>('SELECT * FROM recipes ORDER BY name COLLATE NOCASE', []);
  return rows.map(toRecipe);
}

export async function getRecipe(db: SqlDb, id: number): Promise<Recipe | null> {
  const row = await db.getFirstAsync<RecipeRow>('SELECT * FROM recipes WHERE id = ?', [id]);
  return row ? toRecipe(row) : null;
}

export async function createRecipe(db: SqlDb, input: RecipeInput): Promise<number> {
  const { lastInsertRowId } = await db.runAsync(
    'INSERT INTO recipes (name, meal, kcal, protein_g, carbs_g, fat_g, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [input.name, input.meal, input.kcal, input.proteinG, input.carbsG, input.fatG, input.notes],
  );
  return lastInsertRowId;
}

export async function updateRecipe(db: SqlDb, id: number, input: RecipeInput): Promise<void> {
  await db.runAsync(
    'UPDATE recipes SET name = ?, meal = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, notes = ? WHERE id = ?',
    [input.name, input.meal, input.kcal, input.proteinG, input.carbsG, input.fatG, input.notes, id],
  );
}

/** Las comidas ya registradas con esta receta se conservan (con sus valores). */
export async function deleteRecipe(db: SqlDb, id: number): Promise<void> {
  await db.runAsync('DELETE FROM recipes WHERE id = ?', [id]);
}

// ---------- Comidas del día ----------

export async function loadMealEntries(db: SqlDb, date: IsoDate): Promise<MealEntry[]> {
  const rows = await db.getAllAsync<MealLogRow>('SELECT * FROM meal_log WHERE date = ? ORDER BY id', [date]);
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    recipeId: r.recipe_id,
    name: r.name,
    meal: toMealSlot(r.meal),
    servings: r.servings,
    ...toMacros(r),
  }));
}

export async function addMealEntry(db: SqlDb, date: IsoDate, recipe: Recipe, servings = 1): Promise<number> {
  const { lastInsertRowId } = await db.runAsync(
    `INSERT INTO meal_log (date, recipe_id, name, meal, servings, kcal, protein_g, carbs_g, fat_g)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [date, recipe.id, recipe.name, recipe.meal, servings, recipe.kcal, recipe.proteinG, recipe.carbsG, recipe.fatG],
  );
  return lastInsertRowId;
}

export async function setMealEntryServings(db: SqlDb, id: number, servings: number): Promise<void> {
  if (!(servings > 0)) throw new Error('Las porciones deben ser más que 0');
  await db.runAsync('UPDATE meal_log SET servings = ? WHERE id = ?', [servings, id]);
}

export async function deleteMealEntry(db: SqlDb, id: number): Promise<void> {
  await db.runAsync('DELETE FROM meal_log WHERE id = ?', [id]);
}

// ---------- Objetivos y escenario ----------

export async function loadDietTargets(db: SqlDb): Promise<DietTargets> {
  const rows = await db.getAllAsync<MacroRow & { scenario: string }>('SELECT * FROM diet_targets', []);
  const targets = {} as DietTargets;
  for (const { value } of DIET_SCENARIOS) {
    const row = rows.find((r) => r.scenario === value);
    if (!row) throw new Error(`Falta el objetivo de ${value}`);
    targets[value] = { scenario: value, ...toMacros(row) };
  }
  return targets;
}

export async function setDietTarget(db: SqlDb, scenario: DietScenario, macros: Macros): Promise<void> {
  await db.runAsync(
    `INSERT INTO diet_targets (scenario, kcal, protein_g, carbs_g, fat_g) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(scenario) DO UPDATE SET kcal = excluded.kcal, protein_g = excluded.protein_g,
       carbs_g = excluded.carbs_g, fat_g = excluded.fat_g`,
    [scenario, macros.kcal, macros.proteinG, macros.carbsG, macros.fatG],
  );
}

export async function getDietScenario(db: SqlDb): Promise<DietScenario> {
  const value = await getSetting(db, SETTING_KEYS.dietScenario);
  return DIET_SCENARIOS.find((s) => s.value === value)?.value ?? 'mantenimiento';
}

export async function setDietScenario(db: SqlDb, scenario: DietScenario): Promise<void> {
  await setSetting(db, SETTING_KEYS.dietScenario, scenario);
}
