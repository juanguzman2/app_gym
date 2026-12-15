import { formatKg, parseDecimal } from './format';
import type { FormResult } from './forms';
import type { IsoDate } from './types';

/**
 * Dieta: recetas propias con kcal y macros, objetivos por escenario y el
 * registro de lo que se come cada día. Las kcal mandan (bloquean recetas);
 * los macros son solo recomendación.
 */

export type DietScenario = 'deficit' | 'mantenimiento' | 'volumen';

export const DIET_SCENARIOS: { value: DietScenario; label: string }[] = [
  { value: 'deficit', label: 'Déficit' },
  { value: 'mantenimiento', label: 'Mantenimiento' },
  { value: 'volumen', label: 'Volumen' },
];

export type MealSlot = 'desayuno' | 'almuerzo' | 'cena' | 'snack';

export const MEAL_SLOTS: { value: MealSlot; label: string }[] = [
  { value: 'desayuno', label: 'Desayuno' },
  { value: 'almuerzo', label: 'Almuerzo' },
  { value: 'cena', label: 'Cena' },
  { value: 'snack', label: 'Snack' },
];

export function mealSlotLabel(slot: MealSlot): string {
  return MEAL_SLOTS.find((s) => s.value === slot)?.label ?? slot;
}

export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const ZERO_MACROS: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };

/** Valores por porción. */
export interface Recipe extends Macros {
  id: number;
  name: string;
  meal: MealSlot;
  notes: string | null;
}

export type RecipeInput = Omit<Recipe, 'id'>;

/** Lo que se comió: copia los valores de la receta para que editarla no cambie días pasados. */
export interface MealEntry extends Macros {
  id: number;
  date: IsoDate;
  recipeId: number | null;
  name: string;
  meal: MealSlot;
  servings: number;
}

export interface DietTarget extends Macros {
  scenario: DietScenario;
}

export type DietTargets = Record<DietScenario, DietTarget>;

// ---------- Cálculos ----------

export const SERVING_STEP = 0.5;
export const MAX_SERVINGS = 5;

/** kcal que aportan los macros: 4 por g de proteína y de carbos, 9 por g de grasa. */
export function kcalFromMacros(m: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): number {
  return m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;
}

export function scaleMacros(m: Macros, factor: number): Macros {
  return { kcal: m.kcal * factor, proteinG: m.proteinG * factor, carbsG: m.carbsG * factor, fatG: m.fatG * factor };
}

export function addMacros(a: Macros, b: Macros): Macros {
  return { kcal: a.kcal + b.kcal, proteinG: a.proteinG + b.proteinG, carbsG: a.carbsG + b.carbsG, fatG: a.fatG + b.fatG };
}

export function entryMacros(entry: MealEntry): Macros {
  return scaleMacros(entry, entry.servings);
}

export function dayTotals(entries: MealEntry[]): Macros {
  return entries.reduce((sum, e) => addMacros(sum, entryMacros(e)), ZERO_MACROS);
}

/** Evita que 0,1 + 0,2 bloquee una receta que cabe justo. */
const EPSILON = 0.001;

export type MacroKey = keyof Macros;

export interface BarProgress {
  key: MacroKey;
  label: string;
  unit: 'kcal' | 'g';
  consumed: number;
  target: number;
  /** consumido / objetivo, 0 si el objetivo es 0. Puede pasar de 1. */
  ratio: number;
  remaining: number;
  over: boolean;
}

const BAR_LABELS: Record<MacroKey, { label: string; unit: 'kcal' | 'g' }> = {
  kcal: { label: 'Kcal', unit: 'kcal' },
  proteinG: { label: 'Proteína', unit: 'g' },
  carbsG: { label: 'Carbohidratos', unit: 'g' },
  fatG: { label: 'Grasa', unit: 'g' },
};

/** Las 4 barras: kcal primero, luego proteína, carbos y grasa. */
export function dietProgress(totals: Macros, target: Macros): BarProgress[] {
  return (['kcal', 'proteinG', 'carbsG', 'fatG'] as const).map((key) => {
    const consumed = totals[key];
    const goal = target[key];
    return {
      key,
      ...BAR_LABELS[key],
      consumed,
      target: goal,
      ratio: goal > 0 ? consumed / goal : 0,
      remaining: goal - consumed,
      over: consumed > goal + EPSILON,
    };
  });
}

export interface RecipeFit {
  recipe: Recipe;
  /** Cabe en las kcal que quedan. */
  fits: boolean;
  /** Cuántas kcal se pasaría (0 si cabe). */
  overKcal: number;
  /** Macros que se pasarían del objetivo (solo recomendación, no bloquea). */
  macroWarnings: string[];
}

/** ¿Cabe una porción (o `servings`) de la receta en lo que queda del día? Solo las kcal bloquean. */
export function recipeFit(recipe: Recipe, totals: Macros, target: Macros, servings = 1): RecipeFit {
  const after = addMacros(totals, scaleMacros(recipe, servings));
  const overKcal = Math.max(0, after.kcal - target.kcal);
  const macroWarnings = (['proteinG', 'carbsG', 'fatG'] as const).flatMap((key) => {
    const over = after[key] - target[key];
    // Solo avisa si esta receta es la que hace pasar el objetivo.
    if (target[key] <= 0 || over <= EPSILON || totals[key] > target[key] + EPSILON) return [];
    return [`${BAR_LABELS[key].label.toLowerCase()} +${formatGrams(over)} g`];
  });
  return { recipe, fits: overKcal <= EPSILON, overKcal: overKcal <= EPSILON ? 0 : overKcal, macroWarnings };
}

/** Recetas que caben (primero) y las que ya no caben hoy, cada grupo por nombre. */
export function classifyRecipes(
  recipes: Recipe[],
  totals: Macros,
  target: Macros,
): { available: RecipeFit[]; blocked: RecipeFit[] } {
  const fits = [...recipes]
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((r) => recipeFit(r, totals, target));
  return { available: fits.filter((f) => f.fits), blocked: fits.filter((f) => !f.fits) };
}

/** ¿Se puede subir media porción más de este plato sin pasarse de kcal? */
export function canAddServing(entry: MealEntry, totals: Macros, target: Macros): boolean {
  if (entry.servings + SERVING_STEP > MAX_SERVINGS + EPSILON) return false;
  return totals.kcal + entry.kcal * SERVING_STEP <= target.kcal + EPSILON;
}

/** Orden para mostrar las comidas del día: desayuno, almuerzo, cena, snack; luego como se agregaron. */
export function sortEntries(entries: MealEntry[]): MealEntry[] {
  const order = (slot: MealSlot) => MEAL_SLOTS.findIndex((s) => s.value === slot);
  return [...entries].sort((a, b) => order(a.meal) - order(b.meal) || a.id - b.id);
}

// ---------- Objetivos ----------

/** Reparto por defecto de las kcal: 30 % proteína, 40 % carbohidratos, 30 % grasa. */
export const DEFAULT_MACRO_SPLIT = { protein: 0.3, carbs: 0.4, fat: 0.3 } as const;

/** Gramas de cada macro para unas kcal, con el reparto por defecto, redondeados a 5 g. */
export function defaultMacrosForKcal(kcal: number): Omit<Macros, 'kcal'> {
  const round5 = (n: number) => Math.round(n / 5) * 5;
  return {
    proteinG: round5((kcal * DEFAULT_MACRO_SPLIT.protein) / 4),
    carbsG: round5((kcal * DEFAULT_MACRO_SPLIT.carbs) / 4),
    fatG: round5((kcal * DEFAULT_MACRO_SPLIT.fat) / 9),
  };
}

/** Objetivos iniciales; Juan los cambia en la app. */
export const DEFAULT_DIET_KCAL: Record<DietScenario, number> = {
  deficit: 1700,
  mantenimiento: 2100,
  volumen: 2400,
};

export function defaultDietTargets(): DietTarget[] {
  return DIET_SCENARIOS.map(({ value }) => ({
    scenario: value,
    kcal: DEFAULT_DIET_KCAL[value],
    ...defaultMacrosForKcal(DEFAULT_DIET_KCAL[value]),
  }));
}

// ---------- Formularios ----------

export interface MacroForm {
  kcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export interface RecipeForm extends MacroForm {
  name: string;
  meal: MealSlot | null;
  notes: string;
}

const MAX_RECIPE_KCAL = 5000;
const MAX_DAY_KCAL = 10000;

export function recipeToForm(recipe: Recipe): RecipeForm {
  return { name: recipe.name, meal: recipe.meal, notes: recipe.notes ?? '', ...macrosToForm(recipe) };
}

export function macrosToForm(m: Macros): MacroForm {
  return {
    kcal: formatKg(m.kcal),
    proteinG: formatKg(m.proteinG),
    carbsG: formatKg(m.carbsG),
    fatG: formatKg(m.fatG),
  };
}

export function validateRecipeForm(form: RecipeForm): FormResult<RecipeInput> {
  const name = form.name.trim();
  if (!name) return { ok: false, error: 'Ponle nombre a la receta.' };
  if (!form.meal) return { ok: false, error: 'Elige si es desayuno, almuerzo, cena o snack.' };
  const macros = validateMacros(form, MAX_RECIPE_KCAL);
  if (!macros.ok) return macros;
  return { ok: true, value: { name, meal: form.meal, notes: form.notes.trim() || null, ...macros.value } };
}

export function validateDietTargetForm(form: MacroForm): FormResult<Macros> {
  return validateMacros(form, MAX_DAY_KCAL);
}

/**
 * Kcal escritas a mano: "2.100" es dos mil cien (punto de miles, como se
 * escribe en Colombia), no 2,1. Lo demás se lee como decimal ("450,5").
 */
export function parseKcal(text: string): number | null {
  const clean = text.trim();
  if (/^\d{1,3}(\.\d{3})+$/.test(clean)) return Number(clean.replace(/\./g, ''));
  return parseDecimal(clean);
}

function validateMacros(form: MacroForm, maxKcal: number): FormResult<Macros> {
  const kcal = parseKcal(form.kcal);
  if (kcal === null || kcal <= 0 || kcal > maxKcal) return { ok: false, error: 'Escribe las kcal (un número mayor que 0).' };
  const fields = [
    ['proteinG', 'la proteína'],
    ['carbsG', 'los carbohidratos'],
    ['fatG', 'la grasa'],
  ] as const;
  const grams: Partial<Record<(typeof fields)[number][0], number>> = {};
  for (const [key, label] of fields) {
    const g = parseDecimal(form[key]);
    if (g === null || g < 0 || g > 2000) return { ok: false, error: `Escribe ${label} en gramos (0 si no tiene).` };
    grams[key] = g;
  }
  return {
    ok: true,
    value: { kcal, proteinG: grams.proteinG ?? 0, carbsG: grams.carbsG ?? 0, fatG: grams.fatG ?? 0 },
  };
}

/**
 * Aviso si las kcal escritas no cuadran con los macros (4/4/9) por más de un
 * 15 %: suele ser un error al copiar la etiqueta. No impide guardar.
 */
export function macroKcalMismatch(m: Macros): string | null {
  const fromMacros = kcalFromMacros(m);
  if (m.kcal <= 0 || fromMacros <= 0) return null;
  if (Math.abs(fromMacros - m.kcal) / m.kcal <= 0.15) return null;
  return `Con esos macros salen unas ${formatInt(fromMacros)} kcal, no ${formatInt(m.kcal)}. Revisa si copiaste bien.`;
}

// ---------- Formato ----------

/** 2100 → "2.100" (separador de miles es-CO). */
export function formatInt(n: number): string {
  const rounded = Math.round(n);
  const sign = rounded < 0 ? '-' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Gramos sin decimales salvo que sean pocos: 12,5 → "13"; 0,4 → "0,4". */
export function formatGrams(n: number): string {
  return Math.abs(n) < 1 ? formatKg(Math.round(n * 10) / 10) : formatInt(n);
}

/** "520 kcal · P 30 g · C 50 g · G 18 g" */
export function describeMacros(m: Macros): string {
  return `${formatInt(m.kcal)} kcal · P ${formatGrams(m.proteinG)} g · C ${formatGrams(m.carbsG)} g · G ${formatGrams(m.fatG)} g`;
}

/** 1 → "1 porción"; 1.5 → "1,5 porciones" */
export function describeServings(servings: number): string {
  return `${formatKg(servings)} ${servings === 1 ? 'porción' : 'porciones'}`;
}

/** Texto bajo cada barra: "Quedan 850 kcal" / "Te pasas 120 kcal" / "Completo". */
export function describeBar(bar: BarProgress): string {
  const unit = bar.unit === 'kcal' ? ' kcal' : ' g';
  const fmt = bar.unit === 'kcal' ? formatInt : formatGrams;
  if (bar.over) return `Te pasas ${fmt(-bar.remaining)}${unit}`;
  if (bar.remaining <= EPSILON) return 'Completo';
  return `Quedan ${fmt(bar.remaining)}${unit}`;
}
