import { addDaysIso, daysBetween, isoWeekday } from '../../domain/dates';
import { measurementSchedule } from '../../domain/measurements';
import { SEED_BLOCKS, SEED_ROTATION_EXERCISES } from '../seedData';

describe('seed del programa', () => {
  it.each(SEED_BLOCKS.map((b) => [b.number, b]))(
    'bloque %i: 5 semanas de especialización + 1 de mantenimiento',
    (_n, b) => {
      expect(daysBetween(b.startDate, b.endDate)).toBe(34);
      expect(addDaysIso(b.endDate, 1)).toBe(b.maintStartDate);
      expect(daysBetween(b.maintStartDate, b.maintEndDate)).toBe(6);
      expect(isoWeekday(b.startDate)).toBe(7); // empiezan en domingo
    },
  );

  it('los bloques van seguidos, sin huecos', () => {
    for (let i = 1; i < SEED_BLOCKS.length; i++) {
      const prev = SEED_BLOCKS[i - 1];
      const curr = SEED_BLOCKS[i];
      expect(addDaysIso(prev?.maintEndDate ?? '', 1)).toBe(curr?.startDate);
    }
  });

  it('las mediciones caen en sábado y coinciden con el fin de cada mantenimiento', () => {
    const schedule = measurementSchedule();
    expect(schedule.every((d) => isoWeekday(d) === 6)).toBe(true);
    for (const b of SEED_BLOCKS) expect(schedule).toContain(b.maintEndDate);
    expect(addDaysIso(schedule[0] ?? '', 1)).toBe(SEED_BLOCKS[0]?.startDate);
  });

  it('cada músculo tiene las 4 letras A–D', () => {
    const byMuscle = new Map<string, string[]>();
    for (const e of SEED_ROTATION_EXERCISES) {
      byMuscle.set(e.muscle, [...(byMuscle.get(e.muscle) ?? []), e.letter]);
    }
    expect(Object.fromEntries(byMuscle)).toEqual({
      hombro_lateral: ['A', 'B', 'C', 'D'],
      biceps: ['A', 'B', 'C', 'D'],
      triceps: ['A', 'B', 'C', 'D'],
      gemelos: ['A', 'B', 'C', 'D'],
    });
  });
});
