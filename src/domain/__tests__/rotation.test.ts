import { nextRotationLetter, pickRotationExercise, rotationTable } from '../rotation';
import { indexExercises } from '../sessions';
import { EXERCISES, ROTATION, session, sets } from './fixtures';

const exercisesById = indexExercises(EXERCISES);
const base = { muscle: 'biceps', blockId: 1, exercisesById } as const;

describe('nextRotationLetter', () => {
  it('empieza en A', () => {
    expect(nextRotationLetter({ ...base, sessions: [], beforeDate: '2027-01-03' })).toBe('A');
  });

  it('avanza por sesiones completadas, no por días: saltarse días no rompe la rotación', () => {
    const sessions = [
      session('2027-01-03', sets(5, 10, 12)),
      // 4 y 5 de enero sin entrenar
      session('2027-01-06', sets(6, 20, 14)),
    ];
    expect(nextRotationLetter({ ...base, sessions, beforeDate: '2027-01-10' })).toBe('C');
  });

  it('vuelve a A después de D', () => {
    const sessions = ['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'].map((d, i) =>
      session(d, sets(5 + i, 10, 10)),
    );
    expect(nextRotationLetter({ ...base, sessions, beforeDate: '2027-01-07' })).toBe('A');
  });

  it('solo cuenta sesiones de ese músculo en ese bloque y antes de la fecha', () => {
    const sessions = [
      session('2027-01-03', sets(1, 5, 15)), // solo hombro
      session('2027-01-04', sets(5, 10, 12), { blockId: 3 }), // otro bloque
      session('2027-01-05', sets(5, 10, 12), { type: 'upper', blockId: null }), // no es especialización
      session('2027-01-06', sets(5, 10, 12)), // el mismo día del plan: no cuenta
    ];
    expect(nextRotationLetter({ ...base, sessions, beforeDate: '2027-01-06' })).toBe('A');
  });
});

describe('pickRotationExercise', () => {
  it('devuelve el ejercicio de la letra', () => {
    expect(pickRotationExercise({ rotation: ROTATION, muscle: 'biceps', letter: 'C' })).toEqual({
      letter: 'C',
      exerciseId: 7,
    });
  });

  it('salta al siguiente si el que toca está en la lista a evitar', () => {
    expect(
      pickRotationExercise({ rotation: ROTATION, muscle: 'biceps', letter: 'D', avoidExerciseIds: [8] }),
    ).toEqual({ letter: 'A', exerciseId: 5 });
  });

  it('null si el músculo no tiene rotación', () => {
    expect(pickRotationExercise({ rotation: ROTATION, muscle: 'pecho', letter: 'A' })).toBeNull();
  });
});

describe('rotationTable', () => {
  it('agrupa A–D por músculo en el orden del programa', () => {
    const shuffled = [...ROTATION].reverse();
    const table = rotationTable(shuffled, indexExercises(EXERCISES));
    expect(table.map((r) => r.muscle)).toEqual(['hombro_lateral', 'biceps', 'triceps', 'gemelos']);
    expect(table[1]?.entries.map((e) => [e.letter, e.exercise?.id])).toEqual([
      ['A', 5],
      ['B', 6],
      ['C', 7],
      ['D', 8],
    ]);
  });

  it('letra sin ejercicio: null', () => {
    const table = rotationTable(ROTATION.filter((r) => !(r.muscle === 'biceps' && r.letter === 'D')), indexExercises(EXERCISES));
    expect(table[1]?.entries[3]).toEqual({ letter: 'D', exercise: null });
  });
});
