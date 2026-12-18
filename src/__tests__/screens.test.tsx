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
import DietaScreen from '../../app/(tabs)/dieta';
import DietaObjetivosScreen from '../../app/dieta-objetivos';
import PlantillaScreen from '../../app/plantilla/[id]';
import RecetaScreen from '../../app/receta/[id]';
import { createTestDb } from '../db/__tests__/testDb';
import { migrateDbIfNeeded } from '../db/database';
import { createRecipe, listRecipes, loadDietTargets, loadMealEntries } from '../repositories/dietRepository';
import { getExercise, getLoadIncrements } from '../repositories/exerciseRepository';
import { listMeasurements } from '../repositories/measurementRepository';
import { loadDayRoutines, loadRoutines, setDayRoutine } from '../repositories/planRepository';
import { removeRoutineExercise } from '../repositories/routineRepository';
import { loadSetsForDate } from '../repositories/sessionRepository';
import { getAtHomeDate } from '../repositories/settingsRepository';
import { useRestTimer } from '../store/restTimer';

let mockDb: ReturnType<typeof createTestDb>;
let mockParams: Record<string, string> = {};

// expo-font busca expo-asset, que Metro resuelve dentro de expo/ pero Jest no.
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
// Los avisos del descanso se prueban aparte (restAlarm.test.ts); aquí solo que se piden.
jest.mock('../notifications/restAlarm', () => ({
  scheduleRestAlarm: jest.fn(async () => 'ok'),
  cancelRestAlarm: jest.fn(async () => undefined),
  restAlarmPermission: jest.fn(async () => true),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]),
  useLocalSearchParams: () => mockParams,
  router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn() },
  Stack: { Screen: () => null },
}));

const mockRouter = jest.requireMock<{ router: Record<'push' | 'back' | 'navigate', jest.Mock> }>('expo-router').router;
const mockRestAlarm = jest.requireMock<Record<'scheduleRestAlarm' | 'cancelRestAlarm', jest.Mock>>('../notifications/restAlarm');

async function upperA() {
  return (await loadRoutines(mockDb)).find((r) => r.name === 'Upper A')!;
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
  useRestTimer.setState({ endsAt: null, seconds: 120, total: 120, context: null, alarm: null });
});

afterEach(() => {
  mockDb.close();
  jest.useRealTimers();
});

describe('Entrenar', () => {
  it('registra una serie, arranca el descanso y la muestra', async () => {
    await render(<EntrenarScreen />);

    expect(await screen.findByText('A · Elevación lateral en polea')).toBeTruthy();
    // Sin plantilla por defecto (aunque sea lunes): solo especialización hasta que Juan elija
    expect(screen.queryByText('Press banca')).toBeNull();
    expect(screen.getByText('Sin plantilla: hoy solo especialización. En el orden sigue Upper A.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Upper A'));
    expect(await loadDayRoutines(mockDb)).toEqual([{ date: '2027-01-04', routineId: (await upperA()).id }]);

    // Orden: hombro lateral antes del Upper A (ajustado por E1), bíceps después
    expect(await screen.findByText('Especialización · semana 1 · antes de Upper A')).toBeTruthy();
    expect(screen.getAllByText('Upper A')).toHaveLength(2); // el selector y la sección
    expect(screen.getByText('Especialización · semana 1 · después de Upper A')).toBeTruthy();
    expect(screen.getByText('Press banca')).toBeTruthy();
    expect(screen.getByText('Nota: Compuesto, RIR 2–3, descanso 2–3 min')).toBeTruthy();
    expect(screen.queryByText('Elevaciones laterales cable')).toBeNull();

    // Primera tarjeta: elevación lateral (sin historial → peso vacío)
    await fireEvent.changeText(screen.getAllByLabelText('Peso (kg)')[0]!, '5');
    await fireEvent.changeText(screen.getAllByLabelText('Reps')[0]!, '15');
    await fireEvent.changeText(screen.getAllByLabelText('RIR')[0]!, '2');
    await fireEvent.press(screen.getAllByText('Guardar serie 1')[0]!);

    expect(await screen.findByText(/5 kg × 15 · RIR 2/)).toBeTruthy();
    expect(screen.getByText('1/2')).toBeTruthy();
    expect(screen.getAllByText('Guardar serie 2').length).toBeGreaterThan(0);
    expect(useRestTimer.getState().endsAt).not.toBeNull();
    // Avisos del descanso: 2:00 por defecto, y qué sigue
    expect(mockRestAlarm.scheduleRestAlarm).toHaveBeenCalledWith({
      endsAt: Date.parse('2027-01-04T15:02:00Z'),
      totalSeconds: 120,
      context: { exerciseName: 'Elevación lateral en polea', nextSet: 2, targetSets: 2 },
    });
    expect(screen.getByText('2:00')).toBeTruthy();
    expect(screen.getByText('Elevación lateral en polea · serie 2 de 2')).toBeTruthy();

    // Cuando queda el 20 % la barra avisa; parar quita los avisos
    jest.setSystemTime(new Date('2027-01-04T15:01:40Z'));
    expect(await screen.findByText('0:20 · Prepárate')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Parar descanso'));
    expect(mockRestAlarm.cancelRestAlarm).toHaveBeenCalled();
    expect(useRestTimer.getState().endsAt).toBeNull();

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
    const upper = await upperA();
    for (const e of upper.exercises) await removeRoutineExercise(mockDb, e.id);
    await setDayRoutine(mockDb, '2027-01-04', upper.id);
    await render(<EntrenarScreen />);
    expect(await screen.findByText(/Elegiste Upper A, pero la plantilla está vacía/)).toBeTruthy();
    expect(screen.getByText('A · Elevación lateral en polea')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Editar plantilla')[0]!);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/plantilla/[id]', params: { id: String(upper.id) } });
  });
});

describe('Plantilla', () => {
  it('muestra la rutina base con sus series por fase', async () => {
    mockParams = { id: String((await upperA()).id) };
    await render(<PlantillaScreen />);
    expect(await screen.findByText('1. Press banca')).toBeTruthy();
    expect(screen.getByText('Pecho · 6–8 reps · compuesto')).toBeTruthy();
    expect(screen.getByText('Compuesto, RIR 2–3, descanso 2–3 min')).toBeTruthy();
    expect(screen.getByText('Series por fase')).toBeTruthy();
    expect(screen.getByText('E1: especialización de hombro lateral y bíceps (bloques 1 y 3).')).toBeTruthy();
    expect(screen.getByText('Sin el visto bueno del fisio, los gemelos se quedan como en M.')).toBeTruthy();
  });

  it('cambia series, reps y nota, y abre el selector para agregar', async () => {
    const { id } = await upperA();
    mockParams = { id: String(id) };
    await render(<PlantillaScreen />);

    expect(await screen.findByText('1. Press banca')).toBeTruthy();
    await fireEvent.press(screen.getAllByLabelText('Más')[0]!);
    await waitFor(async () => {
      const upper = (await loadRoutines(mockDb)).find((r) => r.id === id)!;
      expect(upper.exercises[0]?.targetSets).toBe(5);
    });

    await fireEvent.press(screen.getByLabelText('Reps y nota de Press banca'));
    expect(screen.getByLabelText('Reps mín.').props.value).toBe('6');
    await fireEvent.changeText(screen.getByLabelText('Reps mín.'), '5');
    await fireEvent.changeText(screen.getByLabelText('Reps máx.'), '6');
    await fireEvent.changeText(screen.getByLabelText('Nota'), 'Pausa abajo');
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(async () => {
      const first = (await loadRoutines(mockDb)).find((r) => r.id === id)!.exercises[0]!;
      expect([first.repMin, first.repMax, first.note]).toEqual([5, 6, 'Pausa abajo']);
    });
    expect(await screen.findByText('Pecho · 5–6 reps · compuesto')).toBeTruthy();

    await fireEvent.press(screen.getByText('Agregar ejercicio'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/elegir-ejercicio',
      params: { destino: 'plantilla', routineId: String(id) },
    });
  });
});

describe('Elegir ejercicio', () => {
  it('crea un ejercicio nuevo (pregunta si es compuesto) y lo agrega a la plantilla', async () => {
    const { id } = await upperA();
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
    expect(Alert.alert).toHaveBeenCalledWith(
      'Revisa el ejercicio',
      'Indica si es compuesto (en los bloques los compuestos restan 1 serie).',
    );
    await fireEvent.press(screen.getAllByText('Sí')[0]!); // ¿Es compuesto?
    await fireEvent.press(screen.getByText('Crear y usar'));

    expect(mockRouter.back).toHaveBeenCalled();
    const upper = (await loadRoutines(mockDb)).find((r) => r.id === id)!;
    expect(upper.exercises).toHaveLength(9);
    const added = upper.exercises.at(-1)!;
    expect(added.targetSets).toBe(3);
    expect(await getExercise(mockDb, added.exerciseId)).toMatchObject({ name: 'Remo con barra', isCompound: true, homeOk: 'no' });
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
    expect(screen.getByText(/base de datos v5$/)).toBeTruthy();
  });

  it('prueba los avisos del descanso', async () => {
    await render(<AjustesScreen />);
    expect(await screen.findByText('Avisos del descanso')).toBeTruthy();
    expect(await screen.findByText('activadas')).toBeTruthy();
    await fireEvent.press(screen.getByText('Probar avisos (15 s)'));
    expect(mockRestAlarm.scheduleRestAlarm).toHaveBeenCalledWith({
      endsAt: Date.parse('2027-01-04T15:00:15Z'),
      totalSeconds: 15,
      context: null,
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Prueba en marcha',
      'Bloquea el celular: a los 12 s suena «prepárate» y a los 15 s la alarma.',
    );
  });
});

describe('Hoy y Programa', () => {
  it('Hoy muestra el plan y el botón para entrenar', async () => {
    await render(<HoyScreen />);
    expect(await screen.findByText(/Bloque 1 .* Semana 1 de 5/)).toBeTruthy();
    expect(screen.getByText(/^Gym v\d+\.\d+\.\d+$/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Ir a entrenar'));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/entrenar');
  });

  it('Hoy: la plantilla del día se elige (ninguna por defecto), se cambia y se quita', async () => {
    await render(<HoyScreen />);
    expect(await screen.findByText('¿Qué plantilla haces hoy?')).toBeTruthy();
    expect(screen.queryByText(/^Gym: /)).toBeNull();
    expect(screen.getByText('Hoy sin plantilla')).toBeTruthy();

    await fireEvent.press(screen.getByText('Lower B'));
    expect(await screen.findByText('Gym: Lower B')).toBeTruthy();
    expect(screen.getByText('Hoy haces Lower B. Toca otra para cambiarla o la misma para quitarla.')).toBeTruthy();
    expect(screen.queryByText('Hoy sin plantilla')).toBeNull();

    await fireEvent.press(screen.getByText('Upper B'));
    expect(await screen.findByText('Gym: Upper B')).toBeTruthy();
    await fireEvent.press(screen.getByText('Upper B'));
    await waitFor(() => expect(screen.queryByText('Gym: Upper B')).toBeNull());
    expect(await loadDayRoutines(mockDb)).toEqual([]);
  });

  it('Hoy un miércoles: solo especialización y "Hoy entreno en casa"', async () => {
    jest.setSystemTime(new Date('2027-01-06T15:00:00Z'));
    await render(<HoyScreen />);
    expect(await screen.findByText('Solo especialización · 10–15 min')).toBeTruthy();
    expect(screen.queryByText('Hoy no es día de gimnasio.')).toBeNull();
    expect(screen.getByText('A · Elevación lateral en polea')).toBeTruthy();

    await fireEvent(screen.getByLabelText('Hoy entreno en casa'), 'valueChange', true);
    expect(await screen.findByText('B · Elevación lateral con mancuernas')).toBeTruthy();
    expect(await getAtHomeDate(mockDb)).toBe('2027-01-06');
  });

  it('Programa muestra plantillas, cómo se arma el día, rotación y bloques con sus ajustes', async () => {
    await render(<ProgramaScreen />);
    expect(await screen.findByText('Rotación A–D')).toBeTruthy();
    expect(screen.getByText('A · Elevación lateral en polea')).toBeTruthy();
    expect(screen.getByText('15–20 reps · en casa: con banco')).toBeTruthy(); // D · Y-raise
    expect(screen.getByText('Ahora: semana 1 de 5')).toBeTruthy();
    expect(screen.getByText('Upper A → Lower A → Upper B → Lower B')).toBeTruthy();
    expect(
      screen.getAllByText('Upper y lower: Sin hombro lateral y bíceps · Compuestos −1 serie por ejercicio').length,
    ).toBe(2);
    // Sin visto bueno del fisio, en E2 los gemelos del lower no se quitan
    expect(screen.getAllByText('Upper y lower: Sin tríceps · Compuestos −1 serie por ejercicio').length).toBe(2);
    await fireEvent.press(screen.getByText('Upper A'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/plantilla/[id]', params: { id: String((await upperA()).id) } });
  });
});

describe('Dieta', () => {
  const recipe = (name: string, meal: 'desayuno' | 'almuerzo' | 'cena' | 'snack', kcal: number) =>
    createRecipe(mockDb, { name, meal, kcal, proteinG: 30, carbsG: 80, fatG: 20, notes: null });

  it('crea una receta', async () => {
    mockParams = { id: 'nueva', meal: 'desayuno' };
    await render(<RecetaScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Arepa con huevo');
    await fireEvent.changeText(screen.getByLabelText('Kcal'), '450');
    await fireEvent.changeText(screen.getByLabelText('Proteína (g)'), '22');
    await fireEvent.changeText(screen.getByLabelText('Carbohidratos (g)'), '45');
    await fireEvent.changeText(screen.getByLabelText('Grasa (g)'), '19');
    expect(screen.getByText('Según los macros: 439 kcal.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Guardar'));

    expect(mockRouter.back).toHaveBeenCalled();
    expect((await listRecipes(mockDb)).map((r) => [r.name, r.meal, r.kcal])).toEqual([['Arepa con huevo', 'desayuno', 450]]);
  });

  it('al escoger comidas se llenan las barras y se bloquea lo que ya no cabe', async () => {
    await recipe('Desayuno grande', 'desayuno', 1000);
    await recipe('Bandeja paisa', 'almuerzo', 1200);
    await recipe('Ensalada de atún', 'cena', 350);
    await render(<DietaScreen />);

    expect(await screen.findByText('0 / 2.100 kcal')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Agregar Desayuno grande'));

    expect(await screen.findByText('1.000 / 2.100 kcal')).toBeTruthy();
    expect(screen.getByText('Quedan 1.100 kcal')).toBeTruthy();
    expect(screen.queryByLabelText('Agregar Bandeja paisa')).toBeNull();
    expect(screen.getByLabelText('Agregar Ensalada de atún')).toBeTruthy();
    await fireEvent.press(screen.getByText('No caben hoy (1)'));
    expect(screen.getByText('No cabe: te pasas 100 kcal')).toBeTruthy();

    // Media porción más del desayuno: 1500 kcal, cabe
    await fireEvent.press(screen.getByLabelText('Media porción más'));
    expect(await screen.findByText('1.500 / 2.100 kcal')).toBeTruthy();
    expect((await loadMealEntries(mockDb, '2027-01-04'))[0]?.servings).toBe(1.5);

    // De vuelta a 1 porción y en volumen (2.400): la bandeja cabe (1.000 + 1.200 = 2.200).
    await fireEvent.press(screen.getByLabelText('Media porción menos'));
    await fireEvent.press(screen.getByText('Volumen'));
    expect(await screen.findByText('1.000 / 2.400 kcal')).toBeTruthy();
    expect(screen.getByLabelText('Agregar Bandeja paisa')).toBeTruthy();
    expect(screen.queryByText(/No caben hoy/)).toBeNull();
  });

  it('cambia los objetivos (acepta "2.300")', async () => {
    await render(<DietaObjetivosScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Kcal (mantenimiento)'), '2.300');
    await fireEvent.press(screen.getAllByText('Repartir macros desde las kcal')[1]!);
    await fireEvent.press(screen.getByText('Guardar objetivos'));
    expect(mockRouter.back).toHaveBeenCalled();
    expect((await loadDietTargets(mockDb)).mantenimiento).toEqual({
      scenario: 'mantenimiento',
      kcal: 2300,
      proteinG: 175,
      carbsG: 230,
      fatG: 75,
    });
  });
});
