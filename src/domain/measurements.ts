import { addDaysIso, daysBetween } from './dates';
import { sortBlocks } from './blocks';
import { muscleLabelLower } from './muscles';
import type { Block, BodyMeasurement, IsoDate, Muscle } from './types';

/** Primera medición (sábado antes del bloque 1) y cada cuántos días se repite. */
export const MEASUREMENT_START: IsoDate = '2027-01-02';
export const MEASUREMENT_END: IsoDate = '2027-06-19';
export const MEASUREMENT_INTERVAL_DAYS = 14;

/** Una medición cuenta para una fecha objetivo si está a ±3 días. */
const MEASUREMENT_WINDOW_DAYS = 3;

/**
 * Cambio mínimo (cm) para decir que un músculo "cambió". La cinta tiene
 * ruido de medición; por debajo de esto se considera sin cambio.
 */
export const MIN_MEANINGFUL_CHANGE_CM = 0.5;

export function measurementSchedule(
  start: IsoDate = MEASUREMENT_START,
  end: IsoDate = MEASUREMENT_END,
): IsoDate[] {
  const dates: IsoDate[] = [];
  for (let d = start; d <= end; d = addDaysIso(d, MEASUREMENT_INTERVAL_DAYS)) dates.push(d);
  return dates;
}

/** Próxima fecha de medición desde `date` (incluida), o null si ya pasaron todas. */
export function nextMeasurementDate(date: IsoDate, schedule = measurementSchedule()): IsoDate | null {
  return schedule.find((d) => d >= date) ?? null;
}

type MeasurementField = 'armRelaxedCm' | 'calfCm' | 'shouldersCm';

const MUSCLE_FIELD: Record<string, MeasurementField> = {
  hombro_lateral: 'shouldersCm',
  biceps: 'armRelaxedCm',
  triceps: 'armRelaxedCm',
  gemelos: 'calfCm',
};

export function measurementFieldForMuscle(muscle: Muscle): MeasurementField | null {
  return MUSCLE_FIELD[muscle] ?? null;
}

/** Valor del campo en la medición más cercana a `target` (±3 días). */
export function valueNear(
  measurements: BodyMeasurement[],
  field: MeasurementField,
  target: IsoDate,
): number | null {
  let best: { distance: number; value: number } | null = null;
  for (const m of measurements) {
    const value = m[field];
    if (value === null) continue;
    const distance = Math.abs(daysBetween(target, m.date));
    if (distance > MEASUREMENT_WINDOW_DAYS) continue;
    if (best === null || distance < best.distance) best = { distance, value };
  }
  return best?.value ?? null;
}

export interface BlockChange {
  blockNumber: number;
  /** Medida justo antes del bloque (día anterior al inicio). */
  before: number | null;
  /** Medida al final del mantenimiento del bloque. */
  after: number | null;
  /** Medida al final del mantenimiento comparada con la medida inicial. */
  vsInitialCm: number | null;
}

export interface MuscleResponse {
  muscle: Muscle;
  field: MeasurementField;
  blocks: BlockChange[];
  /** Suma de lo que cambió la medida durante los bloques de ese músculo. */
  totalChangeCm: number | null;
  /** null si faltan medidas para decidir. */
  changed: boolean | null;
  message: string | null;
}

/**
 * Regla 10. Al terminar el programa, para cada músculo especializado:
 * compara cada fin de mantenimiento con la medida inicial y suma lo que
 * cambió la medida durante sus bloques (así el brazo se reparte entre los
 * bloques de bíceps y los de tríceps). Si no cambió → mensaje.
 */
export function evaluateMuscleResponse(params: {
  measurements: BodyMeasurement[];
  blocks: Block[];
  minChangeCm?: number;
}): MuscleResponse[] {
  const { measurements, minChangeCm = MIN_MEANINGFUL_CHANGE_CM } = params;
  const blocks = sortBlocks(params.blocks);
  const first = blocks[0];
  if (!first) return [];
  const initialDate = addDaysIso(first.startDate, -1);

  const muscles = [...new Set(blocks.flatMap((b) => b.muscles))];
  const results: MuscleResponse[] = [];

  for (const muscle of muscles) {
    const field = measurementFieldForMuscle(muscle);
    if (!field) continue;
    const initial = valueNear(measurements, field, initialDate);

    const changes: BlockChange[] = blocks
      .filter((b) => b.muscles.includes(muscle))
      .map((b) => {
        const before = valueNear(measurements, field, addDaysIso(b.startDate, -1));
        const after = valueNear(measurements, field, b.maintEndDate);
        return {
          blockNumber: b.number,
          before,
          after,
          vsInitialCm: after !== null && initial !== null ? round1(after - initial) : null,
        };
      });

    const complete = changes.every((c) => c.before !== null && c.after !== null);
    const totalChangeCm = complete
      ? round1(changes.reduce((sum, c) => sum + ((c.after as number) - (c.before as number)), 0))
      : null;
    const changed = totalChangeCm === null ? null : totalChangeCm >= minChangeCm;

    results.push({
      muscle,
      field,
      blocks: changes,
      totalChangeCm,
      changed,
      message:
        changed === false
          ? `La frecuencia no parece ser la palanca para ${muscleLabelLower(muscle)}; prueba otros ejercicios o más trabajo en estiramiento`
          : null,
    });
  }
  return results;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
