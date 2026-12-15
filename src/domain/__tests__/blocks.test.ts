import { advanceMaintenance, findBlockPosition, isProgramFinished } from '../blocks';
import { BLOCK_1, BLOCKS } from './fixtures';

describe('findBlockPosition', () => {
  it.each([
    ['2026-12-15', 'fuera', null, null],
    ['2027-01-02', 'fuera', null, null],
    ['2027-01-03', 'especializacion', 1, 1],
    ['2027-01-09', 'especializacion', 1, 1],
    ['2027-01-10', 'especializacion', 1, 2],
    ['2027-01-17', 'especializacion', 1, 3],
    ['2027-02-06', 'especializacion', 1, 5],
    ['2027-02-07', 'mantenimiento', 1, null],
    ['2027-02-13', 'mantenimiento', 1, null],
    ['2027-02-14', 'especializacion', 2, 1],
    ['2027-06-19', 'mantenimiento', 4, null],
    ['2027-06-20', 'fuera', null, null],
  ])('%s → %s (bloque %s, semana %s)', (date, phase, blockNumber, week) => {
    const pos = findBlockPosition(date, BLOCKS);
    expect(pos.phase).toBe(phase);
    expect(pos.block?.number ?? null).toBe(blockNumber);
    expect(pos.week).toBe(week);
  });
});

describe('advanceMaintenance', () => {
  it('termina la especialización el día anterior y empieza el mantenimiento ese día', () => {
    const advanced = advanceMaintenance(BLOCK_1, '2027-01-28');
    expect(advanced.endDate).toBe('2027-01-27');
    expect(advanced.maintStartDate).toBe('2027-01-28');
    // Las fechas siguientes no se mueven solas.
    expect(advanced.maintEndDate).toBe(BLOCK_1.maintEndDate);
    expect(findBlockPosition('2027-01-28', [advanced]).phase).toBe('mantenimiento');
  });

  it('no permite adelantar fuera de la especialización (no hay "alargar bloque")', () => {
    expect(() => advanceMaintenance(BLOCK_1, '2027-02-08')).toThrow();
    expect(() => advanceMaintenance(BLOCK_1, '2027-01-03')).toThrow();
  });
});

describe('isProgramFinished', () => {
  it('termina después del mantenimiento del bloque 4', () => {
    expect(isProgramFinished('2027-06-19', BLOCKS)).toBe(false);
    expect(isProgramFinished('2027-06-20', BLOCKS)).toBe(true);
  });
});
