import { formatKg, formatRepRange, formatSet, formatSetDetail, parseDecimal } from '../format';

describe('parseDecimal', () => {
  it('acepta coma o punto', () => {
    expect(parseDecimal('12,5')).toBe(12.5);
    expect(parseDecimal(' 7.25 ')).toBe(7.25);
    expect(parseDecimal('10')).toBe(10);
    expect(parseDecimal(',5')).toBe(0.5);
  });

  it('null si está vacío o no es número', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('  ')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('1,2,3')).toBeNull();
    expect(parseDecimal('12.')).toBeNull();
  });
});

describe('formatSet', () => {
  const set = { weightKg: 12.5, reps: 10, rir: 2, pain: 0, exerciseId: 1, setNumber: 1 };

  it('peso × reps con coma decimal', () => {
    expect(formatKg(12.5)).toBe('12,5');
    expect(formatSet(set)).toBe('12,5 kg × 10');
  });

  it('peso corporal: solo reps', () => {
    expect(formatSet({ weightKg: null, reps: 15 })).toBe('15 reps');
    expect(formatSet(set, { isBodyweight: true })).toBe('10 reps');
  });

  it('detalle con RIR y dolor (dolor 0 no se muestra)', () => {
    expect(formatSetDetail(set)).toBe('12,5 kg × 10 · RIR 2');
    expect(formatSetDetail({ ...set, pain: 3 })).toBe('12,5 kg × 10 · RIR 2 · dolor 3');
    expect(formatSetDetail({ ...set, rir: null, pain: null })).toBe('12,5 kg × 10');
  });
});

describe('formatRepRange', () => {
  it('rango, fijo o al fallo técnico', () => {
    expect(formatRepRange({ repMin: 12, repMax: 15 })).toBe('12–15 reps');
    expect(formatRepRange({ repMin: 10, repMax: 10 })).toBe('10 reps');
    expect(formatRepRange({ repMin: null, repMax: null })).toBe('al fallo técnico');
  });
});
