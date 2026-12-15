import {
  describeMeasurement,
  emptyExerciseForm,
  emptyMeasurementForm,
  routineEntryToForm,
  validateRoutineEntryForm,
  exerciseToForm,
  validateExerciseForm,
  validateLoadIncrement,
  validateMeasurementForm,
  validateSetForm,
  type ExerciseForm,
} from '../forms';

const baseExercise: ExerciseForm = {
  name: '  Press banca  ',
  muscle: 'pecho',
  equipment: 'barra',
  repMin: '6',
  repMax: '10',
  loadIncrementKg: '2,5',
  techniqueNote: '',
  isCompound: true,
  homeOk: 'no',
};

describe('validateExerciseForm', () => {
  it('acepta un ejercicio completo y limpia los textos', () => {
    const result = validateExerciseForm(baseExercise);
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Press banca',
        muscle: 'pecho',
        equipment: 'barra',
        repMin: 6,
        repMax: 10,
        loadIncrementKg: 2.5,
        isBodyweight: false,
        isCompound: true,
        homeOk: 'no',
        techniqueNote: null,
      },
    });
  });

  it('pide nombre, músculo, equipo y si es compuesto', () => {
    expect(validateExerciseForm({ ...baseExercise, name: ' ' }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, muscle: null }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, equipment: null }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, isCompound: null })).toEqual({
      ok: false,
      error: 'Indica si es compuesto (en los bloques los compuestos restan 1 serie).',
    });
  });

  it('un ejercicio nuevo arranca sin responder "¿es compuesto?" y no se hace en casa', () => {
    expect(emptyExerciseForm('biceps')).toMatchObject({ muscle: 'biceps', isCompound: null, homeOk: 'no' });
  });

  it('reps: las dos o ninguna (al fallo técnico), y mínimo ≤ máximo', () => {
    const failure = validateExerciseForm({ ...baseExercise, repMin: '', repMax: '' });
    expect(failure.ok && failure.value.repMin === null && failure.value.repMax === null).toBe(true);
    expect(validateExerciseForm({ ...baseExercise, repMin: '8', repMax: '' }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, repMin: '12', repMax: '10' }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, repMin: '0', repMax: '10' }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, repMin: '8,5', repMax: '10' }).ok).toBe(false);
  });

  it('peso corporal: incremento 0 aunque el campo diga otra cosa', () => {
    const result = validateExerciseForm({ ...baseExercise, equipment: 'peso_corporal', loadIncrementKg: '' });
    expect(result.ok && result.value.isBodyweight && result.value.loadIncrementKg === 0).toBe(true);
  });

  it('rechaza incrementos inválidos', () => {
    expect(validateExerciseForm({ ...baseExercise, loadIncrementKg: '' }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, loadIncrementKg: 'dos' }).ok).toBe(false);
    expect(validateExerciseForm({ ...baseExercise, loadIncrementKg: '-1' }).ok).toBe(false);
  });

  it('exerciseToForm ida y vuelta', () => {
    const exercise = {
      id: 3,
      name: 'Curl martillo',
      muscle: 'biceps',
      equipment: 'mancuerna' as const,
      repMin: 8,
      repMax: 12,
      loadIncrementKg: 1,
      isBodyweight: false,
      isCompound: false,
      homeOk: 'si' as const,
      techniqueNote: 'Sin balancear el torso',
    };
    const result = validateExerciseForm(exerciseToForm(exercise));
    const { id: _id, ...rest } = exercise;
    expect(result).toEqual({ ok: true, value: rest });
  });
});

describe('validateSetForm', () => {
  const dumbbell = { isBodyweight: false };
  const bodyweight = { isBodyweight: true };

  it('peso con coma, reps, RIR y dolor opcionales', () => {
    expect(validateSetForm({ weight: '12,5', reps: '10', rir: '', pain: '' }, dumbbell)).toEqual({
      ok: true,
      value: { weightKg: 12.5, reps: 10, rir: null, pain: null },
    });
    expect(validateSetForm({ weight: '8', reps: '12', rir: '2', pain: '3' }, dumbbell)).toEqual({
      ok: true,
      value: { weightKg: 8, reps: 12, rir: 2, pain: 3 },
    });
  });

  it('peso corporal: no pide peso', () => {
    expect(validateSetForm({ weight: '', reps: '15', rir: '0', pain: '' }, bodyweight)).toEqual({
      ok: true,
      value: { weightKg: null, reps: 15, rir: 0, pain: null },
    });
  });

  it('errores: sin reps, sin peso, RIR o dolor fuera de 0–10', () => {
    expect(validateSetForm({ weight: '10', reps: '', rir: '', pain: '' }, dumbbell).ok).toBe(false);
    expect(validateSetForm({ weight: '', reps: '10', rir: '', pain: '' }, dumbbell).ok).toBe(false);
    expect(validateSetForm({ weight: '10', reps: '10', rir: '11', pain: '' }, dumbbell).ok).toBe(false);
    expect(validateSetForm({ weight: '10', reps: '10', rir: '', pain: '12' }, dumbbell).ok).toBe(false);
    expect(validateSetForm({ weight: '10', reps: '10', rir: '-1', pain: '' }, dumbbell).ok).toBe(false);
  });
});

describe('validateMeasurementForm', () => {
  it('guarda solo los campos escritos', () => {
    const form = { ...emptyMeasurementForm(), weightKg: '78,4', armRelaxedCm: '36' };
    expect(validateMeasurementForm('2027-01-02', form)).toEqual({
      ok: true,
      value: {
        date: '2027-01-02',
        weightKg: 78.4,
        bodyFatPct: null,
        armRelaxedCm: 36,
        calfCm: null,
        shouldersCm: null,
        waistCm: null,
        chestCm: null,
        thighCm: null,
      },
    });
  });

  it('pide fecha válida y al menos una medida', () => {
    const form = { ...emptyMeasurementForm(), weightKg: '78' };
    expect(validateMeasurementForm(null, form).ok).toBe(false);
    expect(validateMeasurementForm('2027-01-02', emptyMeasurementForm()).ok).toBe(false);
  });

  it('rechaza valores imposibles', () => {
    expect(validateMeasurementForm('2027-01-02', { ...emptyMeasurementForm(), weightKg: '0' }).ok).toBe(false);
    expect(validateMeasurementForm('2027-01-02', { ...emptyMeasurementForm(), bodyFatPct: '120' }).ok).toBe(false);
    expect(validateMeasurementForm('2027-01-02', { ...emptyMeasurementForm(), calfCm: 'abc' }).ok).toBe(false);
  });
});

describe('describeMeasurement', () => {
  it('lista solo los valores registrados', () => {
    const form = { ...emptyMeasurementForm(), weightKg: '78,4', bodyFatPct: '18', armRelaxedCm: '36' };
    const result = validateMeasurementForm('2027-01-02', form);
    expect(result.ok && describeMeasurement(result.value)).toBe('Peso 78,4 kg · Grasa 18 % · Brazo relajado 36 cm');
  });
});

describe('validateLoadIncrement', () => {
  it('acepta kg con coma y rechaza 0, vacíos o absurdos', () => {
    expect(validateLoadIncrement('1,25', 'Polea')).toEqual({ ok: true, value: 1.25 });
    expect(validateLoadIncrement('0', 'Polea').ok).toBe(false);
    expect(validateLoadIncrement('', 'Polea').ok).toBe(false);
    expect(validateLoadIncrement('100', 'Polea')).toEqual({
      ok: false,
      error: 'El incremento de polea debe ser un número en kg, ej. 2,5.',
    });
  });
});

describe('reps y nota de un ejercicio en una plantilla', () => {
  const lateral = { repMin: 12, repMax: 15 };

  it('prellena con las reps de la plantilla o, si no tiene, con las del ejercicio', () => {
    expect(routineEntryToForm({ repMin: null, repMax: null, note: null }, lateral)).toEqual({
      repMin: '12',
      repMax: '15',
      note: '',
    });
    expect(routineEntryToForm({ repMin: 15, repMax: 20, note: 'Más reps' }, lateral)).toEqual({
      repMin: '15',
      repMax: '20',
      note: 'Más reps',
    });
  });

  it('guarda reps propias solo si cambian; vacías o iguales = las del ejercicio', () => {
    expect(validateRoutineEntryForm({ repMin: '15', repMax: '20', note: ' Punto débil ' }, lateral)).toEqual({
      ok: true,
      value: { repMin: 15, repMax: 20, note: 'Punto débil' },
    });
    expect(validateRoutineEntryForm({ repMin: '12', repMax: '15', note: '' }, lateral)).toEqual({
      ok: true,
      value: { repMin: null, repMax: null, note: null },
    });
    expect(validateRoutineEntryForm({ repMin: '', repMax: '', note: '' }, lateral)).toEqual({
      ok: true,
      value: { repMin: null, repMax: null, note: null },
    });
  });

  it('rechaza reps a medias o al revés', () => {
    expect(validateRoutineEntryForm({ repMin: '10', repMax: '', note: '' }, lateral).ok).toBe(false);
    expect(validateRoutineEntryForm({ repMin: '20', repMax: '15', note: '' }, lateral).ok).toBe(false);
    expect(validateRoutineEntryForm({ repMin: 'x', repMax: '15', note: '' }, lateral).ok).toBe(false);
  });
});
