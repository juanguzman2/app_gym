/**
 * Prueba de humo de las pantallas con una base SQLite real (node:sqlite):
 * que rendericen y que los flujos de edición guarden lo que deben.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import AjustesScreen from '../../app/ajustes';
import ElegirEjercicioScreen from '../../app/elegir-ejercicio';
import CuerpoScreen from '../../app/(tabs)/cuerpo';
import EntrenarScreen from '../../app/(tabs)/entrenar';
import HoyScreen from '../../app/(tabs)/index';
import ProgramaScreen from '../../app/(tabs)/programa';
import PlantillaScreen from '../../app/plantilla/[id]';
import { createTestDb } from '../db/__tests__/testDb';
import { migrateDbIfNeeded } from '../db/database';
import { createExercise, getLoadIncrements } from '../repositories/exerciseRepository';
import { listMeasurements } from '../repositories/measurementRepository';
import { loadRoutines } from '../repositories/planRepository';
import { addRoutineExercise } from '../repositories/routineRepository';
import { loadSetsForDate } from '../repositories/sessionRepository';
import { useRestTimer } from '../store/restTimer';

let mockDb: ReturnType<typeof createTestDb>;
let mockParams: Record<string, string> = {};

// expo-font busca expo-asset, que Metro resuelve dentro de expo/ pero Jest no.
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]),
  useLocalSearchParams: () => mockParams,
  router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn() },
  Stack: { Screen: () => null },
}));

const mockRouter = jest.requireMock<{ router: Record<'push' | 'back' | 'navigate', jest.Mock> }>('expo-router').router;

const bench = {
  name: 'Press banca',
  muscle: 'pecho',
  equipment: 'barra' as const,
  repMin: 6,
  repMax: 10,
  loadIncrementKg: 2.5,
  isBodyweight: false,
  techniqueNote: null,
};

async function upperId() {
  return (await loadRoutines(mockDb)).find((r) => r.kind === 'upper')!.id;
}

beforeEach(async () => {
  // Lunes 4 ene 2027 en Bogotá: bloque 1, semana 1, día de Upper. Solo se fija la fecha.
  jest.useFakeTimers({
    now: new Date('2027-01-04T15:00:00Z'),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
  mockDb = createTestDb();
  await migrateDbIfNeeded(mockDb);
  mockParams = {};
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  useRestTimer.setState({ endsAt: null, seconds: 120 });
});

afterEach(() => {
  mockDb.close();
  jest.useRealTimers();
});

describe('Entrenar', () => {
  it('registra una serie, arranca el descanso y la muestra', async () => {
    await addRoutineExercise(mockDb, await upperId(), await createExercise(mockDb, bench), 4);
    await render(<EntrenarScreen />);

    expect(await screen.findByText('A · Elevación lateral en polea')).toBeTruthy();
    expect(screen.getByText('Press banca')).toBeTruthy();
    expect(screen.getByText('Upper')).toBeTruthy();

    // Primera tarjeta: elevación lateral (sin historial → peso vacío)
    await fireEvent.changeText(screen.getAllByLabelText('Peso (kg)')[0]!, '5');
    await fireEvent.changeText(screen.getAllByLabelText('Reps')[0]!, '15');
    await fireEvent.changeText(screen.getAllByLabelText('RIR')[0]!, '2');
    await fireEvent.press(screen.getAllByText('Guardar serie 1')[0]!);

    expect(await screen.findByText(/5 kg × 15 · RIR 2/)).toBeTruthy();
    expect(screen.getByText('1/2')).toBeTruthy();
    expect(screen.getAllByText('Guardar serie 2').length).toBeGreaterThan(0);
    expect(useRestTimer.getState().endsAt).not.toBeNull();

    const saved = await loadSetsForDate(mockDb, '2027-01-04');
    expect(saved.map((s) => [s.sessionType, s.weightKg, s.reps, s.rir])).toEqual([['especializacion', 5, 15, 2]]);
  });

  it('valida: sin reps no guarda', async () => {
    await render(<EntrenarScreen />);
    await screen.findByText('A · Elevación lateral en polea');
    await fireEvent.changeText(screen.getAllByLabelText('Peso (kg)')[0]!, '5');
    await fireEvent.press(screen.getAllByText('Guardar serie 1')[0]!);
    expect(Alert.alert).toHaveBeenCalledWith('Revisa la serie', 'Escribe las repeticiones.');
    expect(await loadSetsForDate(mockDb, '2027-01-04')).toEqual([]);
  });

  it('plantilla vacía: lo dice y ofrece editarla, aunque haya especialización', async () => {
    await render(<EntrenarScreen />);
    expect(await screen.findByText(/Hoy toca Upper, pero la plantilla está vacía/)).toBeTruthy();
    expect(screen.getByText('A · Elevación lateral en polea')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Editar plantilla')[0]!);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/plantilla/[id]', params: { id: String(await upperId()) } });
  });
});

describe('Plantilla', () => {
  it('cambia días y series, y abre el selector para agregar', async () => {
    const id = await upperId();
    await addRoutineExercise(mockDb, id, await createExercise(mockDb, bench), 3);
    mockParams = { id: String(id) };
    await render(<PlantillaScreen />);

    expect(await screen.findByText('1. Press banca')).toBeTruthy();
    await fireEvent.press(screen.getByText('M')); // martes
    await fireEvent.press(screen.getByLabelText('Más'));
    await waitFor(async () => {
      const upper = (await loadRoutines(mockDb)).find((r) => r.id === id)!;
      expect(upper.weekdays).toEqual([1, 2, 4]);
      expect(upper.exercises[0]?.targetSets).toBe(4);
    });

    await fireEvent.press(screen.getByText('Agregar ejercicio'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/elegir-ejercicio',
      params: { destino: 'plantilla', routineId: String(id) },
    });
  });
});

describe('Elegir ejercicio', () => {
  it('crea un ejercicio nuevo y lo agrega a la plantilla', async () => {
    const id = await upperId();
    mockParams = { destino: 'plantilla', routineId: String(id) };
    await render(<ElegirEjercicioScreen />);

    await fireEvent.press(await screen.findByText('Crear ejercicio nuevo'));
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Remo con barra');
    await fireEvent.press(screen.getAllByText('Espalda')[0]!);
    await fireEvent.press(screen.getByText('Barra'));
    await fireEvent.changeText(screen.getByLabelText('Reps mín.'), '8');
    await fireEvent.changeText(screen.getByLabelText('Reps máx.'), '12');
    expect(screen.getByLabelText('Subir de a (kg)').props.value).toBe('2,5');
    await fireEvent.press(screen.getByText('Crear y usar'));

    expect(mockRouter.back).toHaveBeenCalled();
    const upper = (await loadRoutines(mockDb)).find((r) => r.id === id)!;
    expect(upper.exercises).toHaveLength(1);
    expect(upper.exercises[0]?.targetSets).toBe(3);
  });

  it('rotación: pone el ejercicio elegido en la letra', async () => {
    mockParams = { destino: 'rotacion', muscle: 'biceps', letter: 'C' };
    await render(<ElegirEjercicioScreen />);
    // Filtrado por bíceps: solo salen los 4 curls
    await fireEvent.press(await screen.findByText('Curl predicador (barra Z o máquina)'));
    expect(mockRouter.back).toHaveBeenCalled();
    const row = await mockDb.getFirstAsync<{ name: string }>(
      "SELECT e.name FROM block_rotation r JOIN exercises e ON e.id = r.exercise_id WHERE r.muscle = 'biceps' AND r.letter = 'C'",
      [],
    );
    expect(row?.name).toBe('Curl predicador (barra Z o máquina)');
  });
});

describe('Cuerpo', () => {
  it('guarda una medición y la muestra en el historial', async () => {
    await render(<CuerpoScreen />);
    expect(await screen.findByText('Todavía no hay mediciones.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '78,4');
    await fireEvent.changeText(screen.getByLabelText('Brazo relajado (cm)'), '36');
    await fireEvent.press(screen.getByText('Guardar medición'));
    expect(await screen.findByText('Peso 78,4 kg · Brazo relajado 36 cm')).toBeTruthy();
    expect((await listMeasurements(mockDb))[0]?.date).toBe('2027-01-04');
  });
});

describe('Ajustes', () => {
  it('cambia el incremento de la polea', async () => {
    await render(<AjustesScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Polea (kg)'), '1,25');
    await fireEvent.press(screen.getByText('Guardar incrementos'));
    expect((await getLoadIncrements(mockDb)).polea).toBe(1.25);
    expect(Alert.alert).toHaveBeenCalledWith('Guardado', expect.stringMatching(/^Se actualizaron \d+ ejercicios/));
  });
});

describe('Hoy y Programa', () => {
  it('Hoy muestra el plan y el botón para entrenar', async () => {
    await render(<HoyScreen />);
    expect(await screen.findByText(/Bloque 1 .* Semana 1 de 5/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Ir a entrenar'));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/entrenar');
  });

  it('Programa muestra plantillas, rotación y bloques con sus ajustes', async () => {
    await render(<ProgramaScreen />);
    expect(await screen.findByText('Rotación A–D')).toBeTruthy();
    expect(screen.getByText('A · Elevación lateral en polea')).toBeTruthy();
    expect(screen.getByText('Ahora: semana 1 de 5')).toBeTruthy();
    expect(screen.getAllByText(/Upper: Sin hombro lateral y bíceps/).length).toBe(2);
    await fireEvent.press(screen.getByText('Upper'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/plantilla/[id]', params: { id: String(await upperId()) } });
  });
});
