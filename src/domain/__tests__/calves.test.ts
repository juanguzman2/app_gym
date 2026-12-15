import { evaluateCalves } from '../calves';
import { indexExercises } from '../sessions';
import type { Block, MorningCheck, Session } from '../types';
import { BLOCK_2, BLOCK_4, BLOCKS, EXERCISES, session, sets } from './fixtures';

const exercisesById = indexExercises(EXERCISES);

function evaluate(params: {
  block: Block;
  date: string;
  physioOkCalves?: boolean;
  sessions?: Session[];
  morningChecks?: MorningCheck[];
}) {
  return evaluateCalves({
    blocks: BLOCKS,
    physioOkCalves: params.physioOkCalves ?? true,
    sessions: params.sessions ?? [],
    exercisesById,
    morningChecks: params.morningChecks ?? [],
    block: params.block,
    date: params.date,
  });
}

const cleanBlock2 = [
  session('2027-02-14', sets(13, 40, 12), { blockId: 2 }),
  session('2027-02-16', sets(14, 30, 16, 2, 1), { blockId: 2 }),
];

describe('evaluateCalves (regla 7)', () => {
  it('sin visto bueno del fisio no aparecen', () => {
    expect(evaluate({ block: BLOCK_2, date: '2027-02-14', physioOkCalves: false })).toMatchObject({
      status: 'sin_visto_bueno',
      message: 'Pide el visto bueno de tu fisio para empezar los gemelos',
    });
  });

  it('bloque 2: días alternos', () => {
    expect(evaluate({ block: BLOCK_2, date: '2027-02-14' })).toMatchObject({
      status: 'activos',
      schedule: 'alternos',
    });
  });

  it('dolor > 3/10 en gemelos → fuera del bloque', () => {
    const sessions = [session('2027-02-14', sets(13, 40, 12, 2, 4), { blockId: 2 })];
    expect(evaluate({ block: BLOCK_2, date: '2027-02-16', sessions })).toMatchObject({
      status: 'retirados',
      message: 'Coméntaselo a tu fisio',
    });
  });

  it('Aquiles "peor" → fuera del bloque', () => {
    const morningChecks: MorningCheck[] = [{ date: '2027-02-15', joint: 'aquiles', status: 'peor' }];
    expect(evaluate({ block: BLOCK_2, date: '2027-02-15', sessions: cleanBlock2, morningChecks }).status).toBe(
      'retirados',
    );
  });

  it('bloque 4 a diario si el bloque 2 terminó sin molestias', () => {
    expect(evaluate({ block: BLOCK_4, date: '2027-05-09', sessions: cleanBlock2 }).schedule).toBe('diario');
  });

  it('bloque 4 en días alternos si en el bloque 2 hubo dolor > 3', () => {
    const sessions = [...cleanBlock2, session('2027-03-01', sets(15, 50, 12, 1, 5), { blockId: 2 })];
    expect(evaluate({ block: BLOCK_4, date: '2027-05-09', sessions }).schedule).toBe('alternos');
  });

  it('bloque 4 en días alternos si en el bloque 2 hubo un check de Aquiles "peor" (incluido el mantenimiento)', () => {
    const morningChecks: MorningCheck[] = [{ date: '2027-03-22', joint: 'aquiles', status: 'peor' }];
    expect(evaluate({ block: BLOCK_4, date: '2027-05-09', sessions: cleanBlock2, morningChecks }).schedule).toBe(
      'alternos',
    );
  });

  it('bloque 4 en días alternos si los gemelos no se entrenaron en el bloque 2', () => {
    expect(evaluate({ block: BLOCK_4, date: '2027-05-09', sessions: [] }).schedule).toBe('alternos');
  });

  it('un problema del bloque 2 no retira los gemelos del bloque 4', () => {
    const sessions = [...cleanBlock2, session('2027-03-01', sets(15, 50, 12, 1, 5), { blockId: 2 })];
    expect(evaluate({ block: BLOCK_4, date: '2027-05-09', sessions }).status).toBe('activos');
  });
});
