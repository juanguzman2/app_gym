import type { SqlDb } from '../db/sql';
import type { BodyMeasurement } from '../domain/types';

export interface StoredMeasurement extends BodyMeasurement {
  id: number;
  source: 'manual' | 'bascula_import';
}

interface MeasurementRow {
  id: number;
  date: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  arm_relaxed_cm: number | null;
  calf_cm: number | null;
  shoulders_cm: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  thigh_cm: number | null;
  source: string;
}

export async function addMeasurement(db: SqlDb, m: BodyMeasurement): Promise<number> {
  const { lastInsertRowId } = await db.runAsync(
    `INSERT INTO body_measurements
       (date, weight_kg, body_fat_pct, arm_relaxed_cm, calf_cm, shoulders_cm, waist_cm, chest_cm, thigh_cm, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual')`,
    [m.date, m.weightKg, m.bodyFatPct, m.armRelaxedCm, m.calfCm, m.shouldersCm, m.waistCm, m.chestCm, m.thighCm],
  );
  return lastInsertRowId;
}

/** Más reciente primero. */
export async function listMeasurements(db: SqlDb): Promise<StoredMeasurement[]> {
  const rows = await db.getAllAsync<MeasurementRow>('SELECT * FROM body_measurements ORDER BY date DESC, id DESC', []);
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    weightKg: r.weight_kg,
    bodyFatPct: r.body_fat_pct,
    armRelaxedCm: r.arm_relaxed_cm,
    calfCm: r.calf_cm,
    shouldersCm: r.shoulders_cm,
    waistCm: r.waist_cm,
    chestCm: r.chest_cm,
    thighCm: r.thigh_cm,
    source: r.source === 'bascula_import' ? 'bascula_import' : 'manual',
  }));
}

export async function deleteMeasurement(db: SqlDb, id: number): Promise<void> {
  await db.runAsync('DELETE FROM body_measurements WHERE id = ?', [id]);
}
