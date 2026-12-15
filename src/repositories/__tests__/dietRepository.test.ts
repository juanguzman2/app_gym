import { createTestDb } from '../../db/__tests__/testDb';
import { migrateDbIfNeeded } from '../../db/database';
import { classifyRecipes, dayTotals } from '../../domain/diet';
import {
  addMealEntry,
  createRecipe,
  deleteMealEntry,
  deleteRecipe,
  getDietScenario,
  getRecipe,
  listRecipes,
  loadDietTargets,
  loadMealEntries,
  setDietScenario,
  setDietTarget,
  setMealEntryServings,
  updateRecipe,
} from '../dietRepository';

const arepa = {
  name: 'Arepa con huevo',
  meal: 'desayuno' as const,
  kcal: 450,
  proteinG: 22,
  carbsG: 45,
  fatG: 19,
  notes: null,
};

describe('dieta con la base real', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(async () => {
    db = createTestDb();
    await migrateDbIfNeeded(db);
  });
  afterEach(() => db.close());

  it('la migración deja los 3 escenarios y mantenimiento elegido', async () => {
    const targets = await loadDietTargets(db);
    expect([targets.deficit.kcal, targets.mantenimiento.kcal, targets.volumen.kcal]).toEqual([1700, 2100, 2400]);
    expect(await getDietScenario(db)).toBe('mantenimiento');
  });

  it('cambia escenario y objetivos', async () => {
    await setDietScenario(db, 'deficit');
    await setDietTarget(db, 'deficit', { kcal: 1800, proteinG: 170, carbsG: 160, fatG: 60 });
    expect(await getDietScenario(db)).toBe('deficit');
    expect((await loadDietTargets(db)).deficit).toEqual({
      scenario: 'deficit',
      kcal: 1800,
      proteinG: 170,
      carbsG: 160,
      fatG: 60,
    });
  });

  it('recetas: crear, editar, listar y borrar', async () => {
    const id = await createRecipe(db, arepa);
    await updateRecipe(db, id, { ...arepa, kcal: 480, notes: 'Con queso' });
    expect(await getRecipe(db, id)).toEqual({ id, ...arepa, kcal: 480, notes: 'Con queso' });
    await createRecipe(db, { ...arepa, name: 'Avena', meal: 'snack' });
    expect((await listRecipes(db)).map((r) => r.name)).toEqual(['Arepa con huevo', 'Avena']);
  });

  it('comidas del día: porciones, borrar, y la receta borrada no cambia el día', async () => {
    const id = await createRecipe(db, arepa);
    const recipe = (await getRecipe(db, id))!;
    const entryId = await addMealEntry(db, '2027-01-04', recipe);
    await addMealEntry(db, '2027-01-05', recipe);
    await setMealEntryServings(db, entryId, 1.5);

    await updateRecipe(db, id, { ...arepa, kcal: 600 });
    await deleteRecipe(db, id);

    const day = await loadMealEntries(db, '2027-01-04');
    expect(day.map((e) => [e.name, e.servings, e.kcal, e.recipeId])).toEqual([['Arepa con huevo', 1.5, 450, null]]);
    expect(dayTotals(day).kcal).toBe(675);

    await deleteMealEntry(db, entryId);
    expect(await loadMealEntries(db, '2027-01-04')).toEqual([]);
    expect(await loadMealEntries(db, '2027-01-05')).toHaveLength(1);
    await expect(setMealEntryServings(db, entryId, 0)).rejects.toThrow();
  });

  it('flujo: con un desayuno de 1000 kcal, en mantenimiento ya no cabe una receta de 1200', async () => {
    const big = await createRecipe(db, { ...arepa, name: 'Desayuno grande', kcal: 1000 });
    await createRecipe(db, { ...arepa, name: 'Bandeja paisa', meal: 'almuerzo', kcal: 1200 });
    await addMealEntry(db, '2027-01-04', (await getRecipe(db, big))!);

    const totals = dayTotals(await loadMealEntries(db, '2027-01-04'));
    const targets = await loadDietTargets(db);
    const recipes = await listRecipes(db);
    expect(classifyRecipes(recipes, totals, targets.mantenimiento).blocked.map((f) => f.recipe.name)).toEqual([
      'Bandeja paisa',
    ]);
    expect(classifyRecipes(recipes, totals, targets.volumen).blocked).toEqual([]);
  });
});
