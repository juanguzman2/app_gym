import {
  addDaysIso,
  daysBetween,
  describeWeekdays,
  formatDisplayDate,
  formatDmy,
  isoWeekday,
  parseDmy,
  todayInBogota,
} from '../dates';

describe('fechas', () => {
  it('formatea como "d MMM yyyy" en español', () => {
    expect(formatDisplayDate('2027-01-03')).toBe('3 ene 2027');
    expect(formatDisplayDate('2027-06-19')).toBe('19 jun 2027');
  });

  it('calcula el día de hoy en Bogotá (UTC−5)', () => {
    expect(todayInBogota(new Date('2027-01-03T04:59:00Z'))).toBe('2027-01-02');
    expect(todayInBogota(new Date('2027-01-03T05:00:00Z'))).toBe('2027-01-03');
  });

  it('día ISO de la semana (1 = lunes)', () => {
    expect(isoWeekday('2027-01-03')).toBe(7);
    expect(isoWeekday('2027-01-04')).toBe(1);
  });

  it('suma y resta días de calendario cruzando meses', () => {
    expect(addDaysIso('2027-02-28', 1)).toBe('2027-03-01');
    expect(daysBetween('2027-01-03', '2027-02-06')).toBe(34);
  });
});

describe('fechas escritas a mano (dd/mm/aaaa)', () => {
  it('parseDmy convierte y valida', () => {
    expect(parseDmy('2/1/2027')).toBe('2027-01-02');
    expect(parseDmy(' 16/01/2027 ')).toBe('2027-01-16');
    expect(parseDmy('31/02/2027')).toBeNull();
    expect(parseDmy('2027-01-02')).toBeNull();
    expect(parseDmy('')).toBeNull();
  });

  it('formatDmy es la inversa', () => {
    expect(formatDmy('2027-01-02')).toBe('02/01/2027');
    expect(parseDmy(formatDmy('2027-06-19'))).toBe('2027-06-19');
  });
});

describe('describeWeekdays', () => {
  it('nombra los días en orden', () => {
    expect(describeWeekdays([4, 1])).toBe('lun y jue');
    expect(describeWeekdays([1, 2, 4, 5])).toBe('lun, mar, jue y vie');
    expect(describeWeekdays([6])).toBe('sáb');
    expect(describeWeekdays([])).toBe('ningún día');
  });
});
