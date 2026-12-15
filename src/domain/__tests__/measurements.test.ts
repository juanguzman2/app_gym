import { evaluateMuscleResponse, measurementSchedule, nextMeasurementDate } from '../measurements';
import type { BodyMeasurement } from '../types';
import { BLOCKS } from './fixtures';

describe('calendario de mediciones', () => {
  it('cada 2 semanas en sábado, del 2 ene al 19 jun 2027', () => {
    expect(measurementSchedule()).toEqual([
      '2027-01-02',
      '2027-01-16',
      '2027-01-30',
      '2027-02-13',
      '2027-02-27',
      '2027-03-13',
      '2027-03-27',
      '2027-04-10',
      '2027-04-24',
      '2027-05-08',
      '2027-05-22',
      '2027-06-05',
      '2027-06-19',
    ]);
  });

  it('próxima fecha de medición', () => {
    expect(nextMeasurementDate('2026-12-15')).toBe('2027-01-02');
    expect(nextMeasurementDate('2027-01-16')).toBe('2027-01-16');
    expect(nextMeasurementDate('2027-01-17')).toBe('2027-01-30');
    expect(nextMeasurementDate('2027-06-20')).toBeNull();
  });
});

function m(date: string, values: Partial<BodyMeasurement>): BodyMeasurement {
  return {
    date,
    weightKg: null,
    bodyFatPct: null,
    armRelaxedCm: null,
    calfCm: null,
    shouldersCm: null,
    waistCm: null,
    chestCm: null,
    thighCm: null,
    ...values,
  };
}

describe('evaluateMuscleResponse (regla 10)', () => {
  // Brazo: crece en los bloques de bíceps (1 y 3) y no en los de tríceps (2 y 4).
  // Hombros: crecen. Pantorrilla: no cambia.
  const measurements = [
    m('2027-01-02', { armRelaxedCm: 35, shouldersCm: 120, calfCm: 38 }),
    m('2027-02-13', { armRelaxedCm: 35.6, shouldersCm: 121, calfCm: 38 }),
    m('2027-03-27', { armRelaxedCm: 35.6, shouldersCm: 121, calfCm: 38.1 }),
    m('2027-05-08', { armRelaxedCm: 36.2, shouldersCm: 122, calfCm: 38.1 }),
    m('2027-06-20', { armRelaxedCm: 36.3, shouldersCm: 122, calfCm: 38.2 }), // medida un día tarde
  ];
  const results = evaluateMuscleResponse({ measurements, blocks: BLOCKS });
  const byMuscle = Object.fromEntries(results.map((r) => [r.muscle, r]));

  it('reparte el brazo entre bíceps y tríceps según sus bloques', () => {
    expect(byMuscle.biceps?.totalChangeCm).toBe(1.2);
    expect(byMuscle.biceps?.changed).toBe(true);
    expect(byMuscle.triceps?.totalChangeCm).toBe(0.1);
    expect(byMuscle.triceps?.changed).toBe(false);
  });

  it('compara cada fin de mantenimiento con la medida inicial', () => {
    expect(byMuscle.biceps?.blocks.map((b) => b.vsInitialCm)).toEqual([0.6, 1.2]);
  });

  it('mensaje cuando un músculo no cambió tras sus 2 bloques', () => {
    expect(byMuscle.gemelos?.message).toBe(
      'La frecuencia no parece ser la palanca para gemelos; prueba otros ejercicios o más trabajo en estiramiento',
    );
    expect(byMuscle.hombro_lateral?.message).toBeNull();
  });

  it('sin medidas suficientes no decide', () => {
    const partial = evaluateMuscleResponse({ measurements: measurements.slice(0, 2), blocks: BLOCKS });
    expect(partial.every((r) => r.changed === null)).toBe(true);
  });
});
