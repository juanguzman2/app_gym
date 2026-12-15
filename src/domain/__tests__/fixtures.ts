import { programRoutineAdjustments } from '../routineAdjustments';
import type {
  Block,
  Exercise,
  IsoDate,
  Muscle,
  Routine,
  RotationEntry,
  RotationLetter,
  Session,
  SessionType,
} from '../types';

/** Datos de prueba. Los ejercicios del upper/lower son genéricos solo para los tests. */

function ex(
  id: number,
  muscle: Muscle,
  repMin: number | null,
  repMax: number | null,
  loadIncrementKg = 2.5,
  isBodyweight = false,
): Exercise {
  return {
    id,
    name: `Ejercicio ${id}`,
    muscle,
    repMin,
    repMax,
    techniqueNote: null,
    loadIncrementKg,
    isBodyweight,
    equipment: null,
  };
}

/** Rotación: hombro lateral 1–4, bíceps 5–8, tríceps 9–12, gemelos 13–16. */
export const ROTATION_EXERCISES: Exercise[] = [
  ex(1, 'hombro_lateral', 12, 15),
  ex(2, 'hombro_lateral', 15, 20, 1),
  ex(3, 'hombro_lateral', 10, 15),
  ex(4, 'hombro_lateral', 15, 20, 1),
  ex(5, 'biceps', 10, 12, 1),
  ex(6, 'biceps', 12, 15),
  ex(7, 'biceps', 8, 12, 1),
  ex(8, 'biceps', 10, 12),
  ex(9, 'triceps', 10, 15),
  ex(10, 'triceps', 12, 15),
  ex(11, 'triceps', 8, 12),
  ex(12, 'triceps', null, null, 0, true),
  ex(13, 'gemelos', 10, 15),
  ex(14, 'gemelos', 15, 20),
  ex(15, 'gemelos', 12, 15),
  ex(16, 'gemelos', 10, 15, 1),
];

/** Plantilla genérica de upper (20–27) y lower (30–32). */
export const TEMPLATE_EXERCISES: Exercise[] = [
  ex(20, 'pecho', 6, 10),
  ex(21, 'pecho', 8, 12),
  ex(22, 'espalda', 6, 10),
  ex(23, 'espalda', 8, 12),
  ex(24, 'hombro', 6, 10),
  ex(25, 'hombro_lateral', 12, 15),
  ex(26, 'biceps', 8, 12),
  ex(27, 'triceps', 10, 15),
  ex(30, 'piernas', 6, 10),
  ex(31, 'piernas', 8, 12),
  ex(32, 'gemelos', 10, 15),
];

export const EXERCISES: Exercise[] = [...ROTATION_EXERCISES, ...TEMPLATE_EXERCISES];

const LETTERS: RotationLetter[] = ['A', 'B', 'C', 'D'];
const ROTATION_MUSCLES: [Muscle, number][] = [
  ['hombro_lateral', 1],
  ['biceps', 5],
  ['triceps', 9],
  ['gemelos', 13],
];
export const ROTATION: RotationEntry[] = ROTATION_MUSCLES.flatMap(([muscle, firstId]) =>
  LETTERS.map((letter, i) => ({ muscle, letter, exerciseId: firstId + i })),
);

function block(
  id: number,
  muscles: Muscle[],
  startDate: IsoDate,
  endDate: IsoDate,
  maintStartDate: IsoDate,
  maintEndDate: IsoDate,
): Block {
  return {
    id,
    number: id,
    name: `Bloque ${id}`,
    startDate,
    endDate,
    maintStartDate,
    maintEndDate,
    muscles,
    routineAdjustments: programRoutineAdjustments(muscles),
  };
}

export const BLOCKS: Block[] = [
  block(1, ['hombro_lateral', 'biceps'], '2027-01-03', '2027-02-06', '2027-02-07', '2027-02-13'),
  block(2, ['triceps', 'gemelos'], '2027-02-14', '2027-03-20', '2027-03-21', '2027-03-27'),
  block(3, ['hombro_lateral', 'biceps'], '2027-03-28', '2027-05-01', '2027-05-02', '2027-05-08'),
  block(4, ['triceps', 'gemelos'], '2027-05-09', '2027-06-12', '2027-06-13', '2027-06-19'),
];

export const BLOCK_1 = BLOCKS[0] as Block;
export const BLOCK_2 = BLOCKS[1] as Block;
export const BLOCK_3 = BLOCKS[2] as Block;
export const BLOCK_4 = BLOCKS[3] as Block;

export const UPPER: Routine = {
  id: 1,
  name: 'Upper',
  kind: 'upper',
  weekdays: [1, 4],
  exercises: [
    { id: 1, exerciseId: 20, sortOrder: 1, targetSets: 4 },
    { id: 2, exerciseId: 21, sortOrder: 2, targetSets: 3 },
    { id: 3, exerciseId: 22, sortOrder: 3, targetSets: 4 },
    { id: 4, exerciseId: 23, sortOrder: 4, targetSets: 3 },
    { id: 5, exerciseId: 24, sortOrder: 5, targetSets: 4 },
    { id: 6, exerciseId: 25, sortOrder: 6, targetSets: 3 },
    { id: 7, exerciseId: 26, sortOrder: 7, targetSets: 3 },
    { id: 8, exerciseId: 27, sortOrder: 8, targetSets: 1 },
  ],
};

export const LOWER: Routine = {
  id: 2,
  name: 'Lower',
  kind: 'lower',
  weekdays: [2, 5],
  exercises: [
    { id: 9, exerciseId: 30, sortOrder: 1, targetSets: 4 },
    { id: 10, exerciseId: 31, sortOrder: 2, targetSets: 3 },
    { id: 11, exerciseId: 32, sortOrder: 3, targetSets: 4 },
  ],
};

/** [ejercicio, peso, reps, dolor?] */
export type SetSpec = [number, number | null, number, number?];

let nextSessionId = 1;

export function session(
  date: IsoDate,
  sets: SetSpec[],
  opts: { type?: SessionType; blockId?: number | null } = {},
): Session {
  const counters = new Map<number, number>();
  return {
    id: nextSessionId++,
    date,
    type: opts.type ?? 'especializacion',
    blockId: opts.blockId === undefined ? 1 : opts.blockId,
    sets: sets.map(([exerciseId, weightKg, reps, pain]) => {
      const setNumber = (counters.get(exerciseId) ?? 0) + 1;
      counters.set(exerciseId, setNumber);
      return { exerciseId, setNumber, weightKg, reps, rir: null, pain: pain ?? null };
    }),
  };
}

/** n series iguales del mismo ejercicio. */
export function sets(exerciseId: number, weight: number | null, reps: number, n = 2, pain?: number): SetSpec[] {
  return Array.from({ length: n }, () => [exerciseId, weight, reps, pain] as SetSpec);
}
