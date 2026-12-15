import { evaluatePain, pendingMorningChecks } from '../pain';
import { indexExercises } from '../sessions';
import type { MorningCheck } from '../types';
import { EXERCISES, session, sets } from './fixtures';

const exercisesById = indexExercises(EXERCISES);
const evaluate = (
  sessions: ReturnType<typeof session>[],
  morningChecks: MorningCheck[],
  date: string,
) => evaluatePain({ muscle: 'biceps', blockId: 1, sessions, exercisesById, morningChecks, date });

describe('evaluatePain (regla 6)', () => {
  it('hasta 3/10 es aceptable si amaneció igual o mejor', () => {
    const result = evaluate(
      [session('2027-01-03', sets(5, 10, 12, 2, 3))],
      [{ date: '2027-01-04', joint: 'codo', status: 'igual' }],
      '2027-01-04',
    );
    expect(result.adjustNextSession).toBeNull();
    expect(result.alternateDays).toBe(false);
  });

  it('más de 3/10 → próxima sesión: otro ejercicio y la mitad de series', () => {
    const result = evaluate([session('2027-01-03', sets(5, 10, 12, 2, 4))], [], '2027-01-04');
    expect(result.adjustNextSession).toEqual({ avoidExerciseIds: [5] });
  });

  it('dolor bajo pero amaneció "peor" en el codo → también ajusta', () => {
    const result = evaluate(
      [session('2027-01-03', sets(5, 10, 12, 2, 2))],
      [{ date: '2027-01-04', joint: 'codo', status: 'peor' }],
      '2027-01-04',
    );
    expect(result.adjustNextSession).not.toBeNull();
  });

  it('el check de otra articulación no afecta al bíceps', () => {
    const result = evaluate(
      [session('2027-01-03', sets(5, 10, 12, 2, 2))],
      [{ date: '2027-01-04', joint: 'hombro', status: 'peor' }],
      '2027-01-04',
    );
    expect(result.adjustNextSession).toBeNull();
  });

  it('solo ajusta la sesión siguiente al día malo', () => {
    const result = evaluate(
      [session('2027-01-03', sets(5, 10, 12, 2, 5)), session('2027-01-04', sets(6, 20, 14))],
      [],
      '2027-01-05',
    );
    expect(result.adjustNextSession).toBeNull();
    expect(result.alternateDays).toBe(false);
  });

  it('si se repite en 2 días → días alternos por el resto del bloque', () => {
    const result = evaluate(
      [
        session('2027-01-03', sets(5, 10, 12, 2, 5)),
        session('2027-01-04', sets(6, 20, 14)),
        session('2027-01-05', sets(7, 12, 10, 1, 2)),
        session('2027-01-07', sets(8, 15, 10)),
      ],
      [{ date: '2027-01-06', joint: 'codo', status: 'peor' }],
      '2027-01-20',
    );
    expect(result.alternateDays).toBe(true);
  });
});

describe('pendingMorningChecks', () => {
  const sessions = [
    session('2027-01-03', [
      [5, 10, 12, 2],
      [1, 7.5, 15, 0],
    ]),
  ];

  it('pide el check de las articulaciones con dolor ayer', () => {
    expect(pendingMorningChecks({ date: '2027-01-04', sessions, exercisesById, morningChecks: [] })).toEqual([
      'codo',
    ]);
  });

  it('no lo pide si ya respondió o si no fue ayer', () => {
    expect(
      pendingMorningChecks({
        date: '2027-01-04',
        sessions,
        exercisesById,
        morningChecks: [{ date: '2027-01-04', joint: 'codo', status: 'mejor' }],
      }),
    ).toEqual([]);
    expect(pendingMorningChecks({ date: '2027-01-05', sessions, exercisesById, morningChecks: [] })).toEqual([]);
  });
});
