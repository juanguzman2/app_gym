import { formatKg, parseDecimal } from './format';
import type { BodyMeasurement, Equipment, Exercise, HomeOk, IsoDate, Muscle, RoutineExercise } from './types';

/**
 * Validación de lo que Juan escribe en los formularios. Las pantallas guardan
 * texto y solo llaman a estas funciones al guardar.
 */

export type FormResult<T> = { ok: true; value: T } | { ok: false; error: string };

// ---------- Ejercicios ----------

export interface ExerciseForm {
  name: string;
  muscle: Muscle | null;
  equipment: Equipment | null;
  repMin: string;
  repMax: string;
  loadIncrementKg: string;
  techniqueNote: string;
  /** null hasta que Juan responda "¿es compuesto?". */
  isCompound: boolean | null;
  homeOk: HomeOk;
}

export type ExerciseInput = Omit<Exercise, 'id'>;

export const HOME_OK_OPTIONS: { value: HomeOk; label: string }[] = [
  { value: 'si', label: 'Sí' },
  { value: 'con_banco', label: 'Con banco' },
  { value: 'no', label: 'No' },
];

export function emptyExerciseForm(muscle: Muscle | null = null): ExerciseForm {
  return {
    name: '',
    muscle,
    equipment: null,
    repMin: '',
    repMax: '',
    loadIncrementKg: '',
    techniqueNote: '',
    isCompound: null,
    homeOk: 'no',
  };
}

export const EQUIPMENT_OPTIONS: { value: Equipment; label: string }[] = [
  { value: 'mancuerna', label: 'Mancuerna' },
  { value: 'polea', label: 'Polea' },
  { value: 'maquina', label: 'Máquina' },
  { value: 'barra', label: 'Barra' },
  { value: 'peso_corporal', label: 'Peso corporal' },
];

export function exerciseToForm(exercise: Exercise): ExerciseForm {
  return {
    name: exercise.name,
    muscle: exercise.muscle,
    equipment: exercise.equipment,
    repMin: exercise.repMin === null ? '' : String(exercise.repMin),
    repMax: exercise.repMax === null ? '' : String(exercise.repMax),
    loadIncrementKg: String(exercise.loadIncrementKg).replace('.', ','),
    techniqueNote: exercise.techniqueNote ?? '',
    isCompound: exercise.isCompound,
    homeOk: exercise.homeOk,
  };
}

export function validateExerciseForm(form: ExerciseForm): FormResult<ExerciseInput> {
  const name = form.name.trim();
  if (!name) return { ok: false, error: 'Ponle nombre al ejercicio.' };
  if (!form.muscle) return { ok: false, error: 'Elige el músculo.' };
  if (!form.equipment) return { ok: false, error: 'Elige el equipo.' };
  if (form.isCompound === null) {
    return { ok: false, error: 'Indica si es compuesto (en los bloques los compuestos restan 1 serie).' };
  }

  const repMin = parseWhole(form.repMin);
  const repMax = parseWhole(form.repMax);
  if (repMin === 'invalid' || repMax === 'invalid') {
    return { ok: false, error: 'Las repeticiones deben ser números enteros.' };
  }
  if ((repMin === null) !== (repMax === null)) {
    return { ok: false, error: 'Escribe las reps mínimas y máximas, o deja las dos vacías (al fallo técnico).' };
  }
  if (repMin !== null && repMax !== null && (repMin < 1 || repMin > repMax)) {
    return { ok: false, error: 'Las reps mínimas deben ser al menos 1 y no más que las máximas.' };
  }

  const isBodyweight = form.equipment === 'peso_corporal';
  const increment = isBodyweight ? 0 : parseDecimal(form.loadIncrementKg);
  if (increment === null || increment < 0) {
    return { ok: false, error: 'El incremento de carga debe ser un número en kg (ej. 2,5).' };
  }

  return {
    ok: true,
    value: {
      name,
      muscle: form.muscle,
      equipment: form.equipment,
      repMin,
      repMax,
      loadIncrementKg: increment,
      isBodyweight,
      isCompound: form.isCompound,
      homeOk: form.homeOk,
      techniqueNote: form.techniqueNote.trim() || null,
    },
  };
}

// ---------- Ejercicio dentro de una plantilla ----------

export interface RoutineEntryForm {
  repMin: string;
  repMax: string;
  note: string;
}

export type RoutineEntryInput = Pick<RoutineExercise, 'repMin' | 'repMax' | 'note'>;

/** Prellena con las reps que se usan hoy (las de la plantilla o las del ejercicio). */
export function routineEntryToForm(
  entry: Pick<RoutineExercise, 'repMin' | 'repMax' | 'note'>,
  exercise: Pick<Exercise, 'repMin' | 'repMax'>,
): RoutineEntryForm {
  const own = entry.repMin !== null && entry.repMax !== null;
  const repMin = own ? entry.repMin : exercise.repMin;
  const repMax = own ? entry.repMax : exercise.repMax;
  return {
    repMin: repMin === null ? '' : String(repMin),
    repMax: repMax === null ? '' : String(repMax),
    note: entry.note ?? '',
  };
}

/**
 * Reps y nota de un ejercicio en una plantilla. Si las reps son las mismas
 * del ejercicio (o quedan vacías), se guardan como null: así la plantilla
 * sigue al ejercicio si Juan lo edita.
 */
export function validateRoutineEntryForm(
  form: RoutineEntryForm,
  exercise: Pick<Exercise, 'repMin' | 'repMax'>,
): FormResult<RoutineEntryInput> {
  const repMin = parseWhole(form.repMin);
  const repMax = parseWhole(form.repMax);
  if (repMin === 'invalid' || repMax === 'invalid') {
    return { ok: false, error: 'Las repeticiones deben ser números enteros.' };
  }
  if ((repMin === null) !== (repMax === null)) {
    return { ok: false, error: 'Escribe las reps mínimas y máximas, o deja las dos vacías (las del ejercicio).' };
  }
  if (repMin !== null && repMax !== null && (repMin < 1 || repMin > repMax)) {
    return { ok: false, error: 'Las reps mínimas deben ser al menos 1 y no más que las máximas.' };
  }
  const same = repMin === exercise.repMin && repMax === exercise.repMax;
  return {
    ok: true,
    value: {
      repMin: same ? null : repMin,
      repMax: same ? null : repMax,
      note: form.note.trim() || null,
    },
  };
}

// ---------- Series ----------

export interface SetForm {
  weight: string;
  reps: string;
  rir: string;
  pain: string;
}

export interface SetInput {
  weightKg: number | null;
  reps: number;
  rir: number | null;
  pain: number | null;
}

export function validateSetForm(form: SetForm, exercise: Pick<Exercise, 'isBodyweight'>): FormResult<SetInput> {
  const reps = parseWhole(form.reps);
  if (reps === null || reps === 'invalid' || reps > 200) {
    return { ok: false, error: 'Escribe las repeticiones.' };
  }

  let weightKg: number | null = null;
  if (!exercise.isBodyweight) {
    weightKg = parseDecimal(form.weight);
    if (weightKg === null || weightKg < 0 || weightKg > 1000) {
      return { ok: false, error: 'Escribe el peso en kg.' };
    }
  }

  const rir = parseWhole(form.rir);
  if (rir === 'invalid' || (rir !== null && rir > 10)) {
    return { ok: false, error: 'El RIR va de 0 a 10.' };
  }
  const pain = parseWhole(form.pain);
  if (pain === 'invalid' || (pain !== null && pain > 10)) {
    return { ok: false, error: 'El dolor va de 0 a 10.' };
  }

  return { ok: true, value: { weightKg, reps, rir, pain } };
}

// ---------- Medidas ----------

export type MeasurementField = Exclude<keyof BodyMeasurement, 'date'>;

export const MEASUREMENT_FIELDS: { key: MeasurementField; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Peso', unit: 'kg' },
  { key: 'bodyFatPct', label: 'Grasa', unit: '%' },
  { key: 'armRelaxedCm', label: 'Brazo relajado', unit: 'cm' },
  { key: 'calfCm', label: 'Pantorrilla', unit: 'cm' },
  { key: 'shouldersCm', label: 'Hombros', unit: 'cm' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm' },
  { key: 'chestCm', label: 'Pecho', unit: 'cm' },
  { key: 'thighCm', label: 'Muslo', unit: 'cm' },
];

export type MeasurementForm = Record<MeasurementField, string>;

export function emptyMeasurementForm(): MeasurementForm {
  return Object.fromEntries(MEASUREMENT_FIELDS.map((f) => [f.key, ''])) as MeasurementForm;
}

/** Todo es opcional salvo la fecha, pero al menos un valor tiene que venir. */
export function validateMeasurementForm(date: IsoDate | null, form: MeasurementForm): FormResult<BodyMeasurement> {
  if (!date) return { ok: false, error: 'Revisa la fecha (dd/mm/aaaa).' };
  const value: BodyMeasurement = {
    date,
    weightKg: null,
    bodyFatPct: null,
    armRelaxedCm: null,
    calfCm: null,
    shouldersCm: null,
    waistCm: null,
    chestCm: null,
    thighCm: null,
  };
  let any = false;
  for (const field of MEASUREMENT_FIELDS) {
    const text = form[field.key].trim();
    if (!text) continue;
    const n = parseDecimal(text);
    if (n === null || n <= 0 || (field.key === 'bodyFatPct' && n >= 100)) {
      return { ok: false, error: `Revisa el valor de ${field.label.toLowerCase()}.` };
    }
    value[field.key] = n;
    any = true;
  }
  if (!any) return { ok: false, error: 'Escribe al menos una medida.' };
  return { ok: true, value };
}

function parseWhole(text: string): number | null | 'invalid' {
  const clean = text.trim();
  if (clean === '') return null;
  if (!/^\d+$/.test(clean)) return 'invalid';
  return Number(clean);
}

/** "Peso 78,4 kg · Brazo relajado 36 cm" */
export function describeMeasurement(m: BodyMeasurement): string {
  return MEASUREMENT_FIELDS.flatMap((f) => {
    const v = m[f.key];
    return v === null ? [] : [`${f.label} ${formatKg(v)}${f.unit === '%' ? ' %' : ` ${f.unit}`}`];
  }).join(' · ');
}

// ---------- Ajustes ----------

const MAX_LOAD_INCREMENT_KG = 50;

/** Incremento de carga por equipo (Ajustes): número en kg mayor que 0. */
export function validateLoadIncrement(text: string, equipmentLabel: string): FormResult<number> {
  const kg = parseDecimal(text);
  if (kg === null || kg <= 0 || kg > MAX_LOAD_INCREMENT_KG) {
    return { ok: false, error: `El incremento de ${equipmentLabel.toLowerCase()} debe ser un número en kg, ej. 2,5.` };
  }
  return { ok: true, value: kg };
}
