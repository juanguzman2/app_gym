import {
  canAddServing,
  classifyRecipes,
  dayTotals,
  defaultDietTargets,
  defaultMacrosForKcal,
  describeBar,
  describeMacros,
  describeServings,
  dietProgress,
  formatInt,
  kcalFromMacros,
  macroKcalMismatch,
  parseKcal,
  recipeFit,
  sortEntries,
  validateDietTargetForm,
  validateRecipeForm,
  type MealEntry,
  type Recipe,
  type RecipeForm,
} from '../diet';

function recipe(id: number, name: string, kcal: number, proteinG = 0, carbsG = 0, fatG = 0): Recipe {
  return { id, name, meal: 'almuerzo', notes: null, kcal, proteinG, carbsG, fatG };
}

function entry(id: number, r: Recipe, servings = 1, meal = r.meal): MealEntry {
  return { ...r, id, date: '2027-01-04', recipeId: r.id, meal, servings };
}

const target = { kcal: 2100, proteinG: 160, carbsG: 210, fatG: 70 };
const breakfast = recipe(1, 'Desayuno grande', 1000, 50, 100, 40);
const pasta = recipe(2, 'Pasta con pollo', 900, 60, 110, 20);
const burger = recipe(3, 'Hamburguesa', 1200, 55, 90, 60);
const salad = recipe(4, 'Ensalada de atún', 350, 35, 10, 18);

describe('totales del día', () => {
  it('suma porciones', () => {
    expect(dayTotals([entry(1, breakfast), entry(2, salad, 2)])).toEqual({
      kcal: 1700,
      proteinG: 120,
      carbsG: 120,
      fatG: 76,
    });
  });

  it('las barras muestran consumido, restante y si se pasa', () => {
    const bars = dietProgress(dayTotals([entry(1, breakfast), entry(2, salad, 2)]), target);
    expect(bars.map((b) => [b.label, Math.round(b.ratio * 100), b.over])).toEqual([
      ['Kcal', 81, false],
      ['Proteína', 75, false],
      ['Carbohidratos', 57, false],
      ['Grasa', 109, true],
    ]);
    expect(bars.map(describeBar)).toEqual(['Quedan 400 kcal', 'Quedan 40 g', 'Quedan 90 g', 'Te pasas 6 g']);
  });

  it('objetivo justo: "Completo"', () => {
    const [kcal] = dietProgress({ kcal: 2100, proteinG: 0, carbsG: 0, fatG: 0 }, target);
    expect(describeBar(kcal!)).toBe('Completo');
  });
});

describe('recetas que caben (solo las kcal bloquean)', () => {
  it('con un desayuno de 1000 kcal, la hamburguesa de 1200 ya no cabe', () => {
    const totals = dayTotals([entry(1, breakfast)]);
    const { available, blocked } = classifyRecipes([burger, pasta, salad, breakfast], totals, target);
    expect(available.map((f) => f.recipe.name)).toEqual(['Desayuno grande', 'Ensalada de atún', 'Pasta con pollo']);
    expect(blocked.map((f) => [f.recipe.name, f.overKcal])).toEqual([['Hamburguesa', 100]]);
  });

  it('cabe justo en el límite', () => {
    const totals = dayTotals([entry(1, recipe(9, 'x', 1200.1))]);
    expect(recipeFit(recipe(8, 'y', 899.9), totals, target).fits).toBe(true);
  });

  it('si ya se pasó (cambió a déficit), no cabe nada', () => {
    const totals = dayTotals([entry(1, breakfast), entry(2, pasta)]);
    const deficit = { kcal: 1700, proteinG: 130, carbsG: 170, fatG: 55 };
    expect(classifyRecipes([salad], totals, deficit).available).toEqual([]);
  });

  it('los macros solo avisan, no bloquean', () => {
    const totals = dayTotals([entry(1, breakfast)]); // grasa 40 de 70
    const fatty = recipe(5, 'Aguacate con huevos', 500, 20, 10, 40);
    const fit = recipeFit(fatty, totals, target);
    expect(fit.fits).toBe(true);
    expect(fit.macroWarnings).toEqual(['grasa +10 g']);
  });

  it('no repite el aviso de un macro que ya estaba pasado', () => {
    const totals = { kcal: 1000, proteinG: 50, carbsG: 50, fatG: 80 };
    expect(recipeFit(salad, totals, target).macroWarnings).toEqual([]);
  });
});

describe('porciones', () => {
  it('media porción más solo si cabe', () => {
    const e = entry(1, pasta); // 900
    expect(canAddServing(e, dayTotals([e]), target)).toBe(true); // 900 + 450 = 1350
    const two = entry(1, pasta, 2); // 1800
    expect(canAddServing(two, dayTotals([two]), target)).toBe(false); // +450 → 2250
  });

  it('máximo 5 porciones', () => {
    const tiny = entry(1, recipe(6, 'Café', 5), 5);
    expect(canAddServing(tiny, dayTotals([tiny]), target)).toBe(false);
  });

  it('describe porciones', () => {
    expect(describeServings(1)).toBe('1 porción');
    expect(describeServings(1.5)).toBe('1,5 porciones');
  });
});

describe('orden de las comidas del día', () => {
  it('desayuno, almuerzo, cena, snack y luego como se agregaron', () => {
    const entries = [
      entry(1, { ...salad, meal: 'cena' }),
      entry(2, { ...breakfast, meal: 'desayuno' }),
      entry(3, { ...pasta, meal: 'snack' }),
      entry(4, { ...burger, meal: 'desayuno' }),
    ];
    expect(sortEntries(entries).map((e) => e.id)).toEqual([2, 4, 1, 3]);
  });
});

describe('objetivos', () => {
  it('reparto por defecto 30/40/30 redondeado a 5 g', () => {
    expect(defaultMacrosForKcal(2100)).toEqual({ proteinG: 160, carbsG: 210, fatG: 70 });
  });

  it('tres escenarios: déficit, mantenimiento (2100) y volumen', () => {
    expect(defaultDietTargets().map((t) => [t.scenario, t.kcal])).toEqual([
      ['deficit', 1700],
      ['mantenimiento', 2100],
      ['volumen', 2400],
    ]);
  });

  it('valida el formulario de objetivos', () => {
    expect(validateDietTargetForm({ kcal: '2100', proteinG: '160', carbsG: '210', fatG: '' }).ok).toBe(false);
    expect(validateDietTargetForm({ kcal: '0', proteinG: '160', carbsG: '210', fatG: '70' }).ok).toBe(false);
    expect(validateDietTargetForm({ kcal: '2100', proteinG: '160', carbsG: '210', fatG: '70' })).toEqual({
      ok: true,
      value: { kcal: 2100, proteinG: 160, carbsG: 210, fatG: 70 },
    });
  });
});

describe('formulario de receta', () => {
  const form: RecipeForm = {
    name: ' Arepa con huevo ',
    meal: 'desayuno',
    kcal: '450',
    proteinG: '22',
    carbsG: '45,5',
    fatG: '19',
    notes: '',
  };

  it('acepta macros con coma y limpia el nombre', () => {
    expect(validateRecipeForm(form)).toEqual({
      ok: true,
      value: { name: 'Arepa con huevo', meal: 'desayuno', notes: null, kcal: 450, proteinG: 22, carbsG: 45.5, fatG: 19 },
    });
  });

  it('pide nombre, comida, kcal y los tres macros (0 vale)', () => {
    expect(validateRecipeForm({ ...form, name: '' }).ok).toBe(false);
    expect(validateRecipeForm({ ...form, meal: null }).ok).toBe(false);
    expect(validateRecipeForm({ ...form, kcal: '' }).ok).toBe(false);
    expect(validateRecipeForm({ ...form, kcal: '0' }).ok).toBe(false);
    expect(validateRecipeForm({ ...form, fatG: '' }).ok).toBe(false);
    expect(validateRecipeForm({ ...form, fatG: '0' }).ok).toBe(true);
  });

  it('avisa si las kcal no cuadran con los macros', () => {
    expect(kcalFromMacros({ proteinG: 22, carbsG: 45.5, fatG: 19 })).toBe(441);
    expect(macroKcalMismatch({ kcal: 450, proteinG: 22, carbsG: 45.5, fatG: 19 })).toBeNull();
    expect(macroKcalMismatch({ kcal: 250, proteinG: 22, carbsG: 45.5, fatG: 19 })).toBe(
      'Con esos macros salen unas 441 kcal, no 250. Revisa si copiaste bien.',
    );
  });
});

describe('parseKcal', () => {
  it('punto de miles como en Colombia', () => {
    expect(parseKcal('2.100')).toBe(2100);
    expect(parseKcal('12.500')).toBe(12500);
    expect(parseKcal('2100')).toBe(2100);
    expect(parseKcal('450,5')).toBe(450.5);
    expect(parseKcal('2.5')).toBe(2.5);
    expect(parseKcal('')).toBeNull();
  });

  it('en el formulario', () => {
    const result = validateDietTargetForm({ kcal: '2.100', proteinG: '160', carbsG: '210', fatG: '70' });
    expect(result.ok && result.value.kcal).toBe(2100);
  });
});

describe('formato', () => {
  it('miles con punto', () => {
    expect(formatInt(2100)).toBe('2.100');
    expect(formatInt(950.4)).toBe('950');
    expect(formatInt(12345)).toBe('12.345');
  });

  it('describe una receta', () => {
    expect(describeMacros(salad)).toBe('350 kcal · P 35 g · C 10 g · G 18 g');
  });
});
