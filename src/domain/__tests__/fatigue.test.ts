import { detectFatigue } from '../fatigue';
import { indexExercises } from '../sessions';
import { EXERCISES, session, sets } from './fixtures';

const exercisesById = indexExercises(EXERCISES);
const detect = (sessions: ReturnType<typeof session>[], date: string) =>
  detectFatigue({ muscle: 'biceps', blockId: 1, sessions, exercisesById, date });

/** Una vuelta completa de rotación (A–D) con la serie 1 en `reps`. */
function cycle(dates: string[], reps: [number, number, number, number]) {
  return dates.map((d, i) => session(d, sets(5 + i, 10, reps[i] as number)));
}

const CYCLE_1 = ['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'];
const CYCLE_2 = ['2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'];
const CYCLE_3 = ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14'];

describe('detectFatigue (regla 5)', () => {
  it('sin caídas → ok', () => {
    const sessions = [...cycle(CYCLE_1, [12, 12, 12, 12]), ...cycle(CYCLE_2, [12, 13, 12, 11])];
    expect(detect(sessions, '2027-01-11').status).toBe('ok');
  });

  it('caída de ≥2 reps en 2 sesiones seguidas → descansa 1 día (al día siguiente)', () => {
    const sessions = [...cycle(CYCLE_1, [12, 12, 12, 12]), ...cycle(CYCLE_2, [12, 12, 10, 10])];
    const result = detect(sessions, '2027-01-11');
    expect(result.status).toBe('descansar');
    expect(result.message).toBe('Descansa bíceps 1 día.');
    expect(result.restTriggeredOn).toBe('2027-01-10');
  });

  it('una sola caída no basta', () => {
    const sessions = [...cycle(CYCLE_1, [12, 12, 12, 12]), ...cycle(CYCLE_2, [12, 12, 10, 12])];
    expect(detect(sessions, '2027-01-11').status).toBe('ok');
  });

  it('caídas no seguidas no cuentan', () => {
    const sessions = [...cycle(CYCLE_1, [12, 12, 12, 12]), ...cycle(CYCLE_2, [12, 10, 12, 10])];
    expect(detect(sessions, '2027-01-11').status).toBe('ok');
  });

  it('solo compara con el mismo ejercicio y el mismo peso', () => {
    const sessions = [
      ...cycle(CYCLE_1, [12, 12, 12, 12]),
      session('2027-01-07', sets(5, 10, 12)),
      session('2027-01-08', sets(6, 10, 12)),
      session('2027-01-09', sets(7, 12.5, 8)), // subió el peso: no es comparable
      session('2027-01-10', sets(8, 12.5, 8)),
    ];
    expect(detect(sessions, '2027-01-11').status).toBe('ok');
  });

  it('el aviso de descanso dura solo el día siguiente', () => {
    const sessions = [...cycle(CYCLE_1, [12, 12, 12, 12]), ...cycle(CYCLE_2, [12, 12, 10, 10])];
    expect(detect(sessions, '2027-01-12').status).toBe('ok');
  });

  it('si vuelve a pasar después del descanso → termina el bloque', () => {
    const sessions = [
      ...cycle(CYCLE_1, [12, 12, 12, 12]),
      ...cycle(CYCLE_2, [12, 12, 10, 10]),
      // 11 ene: descanso. Luego caen otra vez A y B frente a la vuelta anterior.
      session('2027-01-12', sets(5, 10, 10)),
      session('2027-01-13', sets(6, 10, 9)),
    ];
    const result = detect(sessions, '2027-01-14');
    expect(result.status).toBe('terminar_bloque');
    expect(result.message).toContain('Termina el bloque aquí y pasa a mantenimiento');
  });

  it('ignora sesiones de otros bloques', () => {
    const sessions = [
      ...cycle(CYCLE_1, [12, 12, 12, 12]),
      ...CYCLE_3.map((d, i) => session(d, sets(5 + i, 10, 8), { blockId: 3 })),
    ];
    expect(detect(sessions, '2027-01-15').status).toBe('ok');
  });
});
