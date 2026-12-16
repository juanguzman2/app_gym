import type { Platform as PlatformType } from 'react-native';

import type { RestContext } from '../../domain/rest';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  dismissNotificationAsync: jest.fn(async () => undefined),
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { MAX: 5 },
  AndroidAudioUsage: { ALARM: 4 },
  AndroidAudioContentType: { SONIFICATION: 4 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  AndroidNotificationPriority: { MAX: 'max' },
}));
jest.mock('../../../modules/rest-timer-notification', () => ({
  showRestCountdown: jest.fn(() => true),
  hideRestCountdown: jest.fn(),
}));

type Mocked = Record<string, jest.Mock>;
let notifications: Mocked;
let countdown: Mocked;
let alarm: typeof import('../restAlarm');
let platform: typeof PlatformType;

const NOW = Date.parse('2027-01-04T15:00:00Z');
const pressBanca: RestContext = { exerciseName: 'Press banca', nextSet: 3, targetSets: 4 };

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  // Módulo nuevo en cada prueba: los canales se crean una vez por arranque de la app.
  jest.resetModules();
  platform = jest.requireActual<typeof import('react-native')>('react-native').Platform;
  jest.replaceProperty(platform, 'OS', 'android');
  notifications = jest.requireMock('expo-notifications');
  countdown = jest.requireMock('../../../modules/rest-timer-notification');
  alarm = jest.requireActual('../restAlarm');
  for (const fn of [...Object.values(notifications), ...Object.values(countdown)]) {
    if (jest.isMockFunction(fn)) fn.mockClear();
  }
  notifications.getPermissionsAsync!.mockResolvedValue({ granted: true, canAskAgain: true });
  notifications.requestPermissionsAsync!.mockResolvedValue({ granted: true, canAskAgain: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('scheduleRestAlarm', () => {
  it('programa "prepárate" al 80 % y la alarma al final, y muestra la cuenta regresiva', async () => {
    const status = await alarm.scheduleRestAlarm({ endsAt: NOW + 120_000, totalSeconds: 120, context: pressBanca });

    expect(status).toBe('ok');
    expect(notifications.scheduleNotificationAsync!.mock.calls.map(([request]) => request)).toEqual([
      {
        identifier: 'descanso-preparate',
        content: expect.objectContaining({
          title: 'Prepárate · quedan 24 s',
          body: 'Sigue: Press banca · serie 3 de 4',
          sound: 'descanso_preparate.wav',
        }),
        trigger: { type: 'date', date: NOW + 96_000, channelId: 'descanso-preparate-v1', delivery: 'alarmClock' },
      },
      {
        identifier: 'descanso-empieza',
        content: expect.objectContaining({
          title: '¡A entrenar!',
          body: 'Press banca · serie 3 de 4',
          sound: 'descanso_alarma.wav',
        }),
        trigger: { type: 'date', date: NOW + 120_000, channelId: 'descanso-empieza-v1', delivery: 'alarmClock' },
      },
    ]);
    expect(countdown.showRestCountdown).toHaveBeenCalledWith(NOW + 120_000, 'Descanso', 'Sigue: Press banca · serie 3 de 4');
  });

  it('crea los canales con sonido de alarma una sola vez', async () => {
    await alarm.scheduleRestAlarm({ endsAt: NOW + 90_000, totalSeconds: 90, context: null });
    await alarm.scheduleRestAlarm({ endsAt: NOW + 90_000, totalSeconds: 90, context: null });

    expect(notifications.setNotificationChannelAsync!.mock.calls).toEqual([
      [
        'descanso-preparate-v1',
        expect.objectContaining({ sound: 'descanso_preparate.wav', audioAttributes: { usage: 4, contentType: 4 } }),
      ],
      [
        'descanso-empieza-v1',
        expect.objectContaining({ sound: 'descanso_alarma.wav', audioAttributes: { usage: 4, contentType: 4 } }),
      ],
    ]);
  });

  it('reemplaza los avisos del descanso anterior', async () => {
    await alarm.scheduleRestAlarm({ endsAt: NOW + 90_000, totalSeconds: 90, context: null });

    const cancelled = notifications.cancelScheduledNotificationAsync!.mock.calls.map(([id]) => id);
    expect(cancelled).toEqual(['descanso-preparate', 'descanso-empieza']);
    const firstSchedule = notifications.scheduleNotificationAsync!.mock.invocationCallOrder[0]!;
    expect(Math.max(...notifications.cancelScheduledNotificationAsync!.mock.invocationCallOrder)).toBeLessThan(firstSchedule);
  });

  it('si el aviso de prepararse ya pasó, solo programa el final', async () => {
    await alarm.scheduleRestAlarm({ endsAt: NOW + 10_000, totalSeconds: 120, context: null });

    expect(notifications.scheduleNotificationAsync!.mock.calls.map(([r]) => r.identifier)).toEqual(['descanso-empieza']);
  });

  it('pide el permiso la primera vez; si lo niega, no programa nada', async () => {
    notifications.getPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: true });
    notifications.requestPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: false });

    const status = await alarm.scheduleRestAlarm({ endsAt: NOW + 90_000, totalSeconds: 90, context: null });

    expect(status).toBe('sin_permiso');
    expect(notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(countdown.showRestCountdown).not.toHaveBeenCalled();
  });

  it('si ya lo negó para siempre, no vuelve a preguntar', async () => {
    notifications.getPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: false });

    expect(await alarm.scheduleRestAlarm({ endsAt: NOW + 90_000, totalSeconds: 90, context: null })).toBe('sin_permiso');
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('fuera de Android no hace nada', async () => {
    jest.replaceProperty(platform, 'OS', 'ios');
    expect(await alarm.scheduleRestAlarm({ endsAt: NOW + 90_000, totalSeconds: 90, context: null })).toBe('ok');
    expect(notifications.getPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('cancelRestAlarm', () => {
  it('quita los avisos pendientes, los que ya llegaron y la cuenta regresiva', async () => {
    await alarm.cancelRestAlarm();

    expect(notifications.cancelScheduledNotificationAsync!.mock.calls.map(([id]) => id)).toEqual([
      'descanso-preparate',
      'descanso-empieza',
    ]);
    expect(notifications.dismissNotificationAsync!.mock.calls.map(([id]) => id)).toEqual([
      'descanso-preparate',
      'descanso-empieza',
    ]);
    expect(countdown.hideRestCountdown).toHaveBeenCalled();
  });

  it('parar justo después de empezar no deja avisos programados', async () => {
    const scheduled = alarm.scheduleRestAlarm({ endsAt: NOW + 90_000, totalSeconds: 90, context: null });
    const cancelled = alarm.cancelRestAlarm();
    await Promise.all([scheduled, cancelled]);

    const lastSchedule = Math.max(...notifications.scheduleNotificationAsync!.mock.invocationCallOrder);
    const lastCancel = Math.max(...notifications.cancelScheduledNotificationAsync!.mock.invocationCallOrder);
    expect(lastCancel).toBeGreaterThan(lastSchedule);
    expect(countdown.hideRestCountdown!.mock.invocationCallOrder.at(-1)).toBeGreaterThan(
      countdown.showRestCountdown!.mock.invocationCallOrder[0]!,
    );
  });
});

describe('configureRestAlarm', () => {
  it('con la app abierta los avisos se muestran y suenan', async () => {
    alarm.configureRestAlarm();
    const handler = notifications.setNotificationHandler!.mock.calls[0]![0] as {
      handleNotification: () => Promise<Record<string, unknown>>;
    };
    expect(await handler.handleNotification()).toMatchObject({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
    });
  });
});
