/**
 * Avisos del descanso en el celular: dos notificaciones con sonido de alarma
 * (prepárate / ¡a entrenar!) y la cuenta regresiva en la barra de
 * notificaciones. Qué decir y cuándo lo decide `src/domain/rest.ts`.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { hideRestCountdown, showRestCountdown } from '../../modules/rest-timer-notification';
import { restAlerts, restCountdownText, type RestAlertKind, type RestContext } from '../domain/rest';

export type RestAlarmStatus = 'ok' | 'sin_permiso';

/**
 * Canales de Android. El sonido de un canal no se puede cambiar después de
 * crearlo: si cambias un sonido, sube la versión del id.
 */
export const REST_CHANNELS: Record<RestAlertKind, { id: string; name: string; sound: string; vibration: number[] }> = {
  preparate: {
    id: 'descanso-preparate-v1',
    name: 'Descanso: prepárate',
    sound: 'descanso_preparate.wav',
    vibration: [0, 250, 150, 250],
  },
  empieza: {
    id: 'descanso-empieza-v1',
    name: 'Descanso: ¡a entrenar!',
    sound: 'descanso_alarma.wav',
    vibration: [0, 600, 200, 600, 200, 900],
  },
};

/** Ids fijos: programar otro descanso reemplaza los avisos del anterior. */
const ALERT_IDS: Record<RestAlertKind, string> = {
  preparate: 'descanso-preparate',
  empieza: 'descanso-empieza',
};

const isAndroid = () => Platform.OS === 'android';

let channelsReady = false;
let queue: Promise<unknown> = Promise.resolve();

/** Las llamadas se hacen en orden: parar justo después de empezar no deja avisos sueltos. */
function serial<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.catch(() => undefined);
  return result;
}

/** Se llama una vez al abrir la app: con la app abierta los avisos también suenan. */
export function configureRestAlarm(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      priority: Notifications.AndroidNotificationPriority.MAX,
    }),
  });
}

async function ensureChannels(): Promise<void> {
  if (channelsReady) return;
  for (const channel of Object.values(REST_CHANNELS)) {
    await Notifications.setNotificationChannelAsync(channel.id, {
      name: channel.name,
      importance: Notifications.AndroidImportance.MAX,
      sound: channel.sound,
      // Uso "alarma": suena con el volumen de la alarma, aunque el celular esté en vibrar.
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.ALARM,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      },
      vibrationPattern: channel.vibration,
      enableVibrate: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      showBadge: false,
    });
  }
  channelsReady = true;
}

/** Pide el permiso de notificaciones la primera vez. */
async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function clear(): Promise<void> {
  hideRestCountdown();
  for (const id of Object.values(ALERT_IDS)) {
    await Notifications.cancelScheduledNotificationAsync(id);
    await Notifications.dismissNotificationAsync(id);
  }
}

/**
 * Programa los avisos de un descanso que termina en `endsAt` (ms) y muestra
 * la cuenta regresiva. Reemplaza los del descanso anterior.
 */
export function scheduleRestAlarm(input: {
  endsAt: number;
  totalSeconds: number;
  context: RestContext | null;
}): Promise<RestAlarmStatus> {
  return serial(async () => {
    if (!isAndroid()) return 'ok';
    await clear();
    if (!(await ensurePermission())) return 'sin_permiso';
    await ensureChannels();

    const startsAt = input.endsAt - input.totalSeconds * 1000;
    for (const alert of restAlerts(input.totalSeconds, input.context)) {
      const date = startsAt + alert.afterSeconds * 1000;
      if (date <= Date.now()) continue;
      const channel = REST_CHANNELS[alert.kind];
      await Notifications.scheduleNotificationAsync({
        identifier: ALERT_IDS[alert.kind],
        content: {
          title: alert.title,
          body: alert.body,
          sound: channel.sound,
          vibrate: channel.vibration,
          priority: Notifications.AndroidNotificationPriority.MAX,
          data: { kind: alert.kind },
        },
        // "alarmClock": Android no lo retrasa para ahorrar batería.
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
          channelId: channel.id,
          delivery: 'alarmClock',
        },
      });
    }

    const text = restCountdownText(input.context);
    showRestCountdown(input.endsAt, text.title, text.body);
    return 'ok';
  });
}

/** Quita los avisos pendientes, los que ya llegaron y la cuenta regresiva. */
export function cancelRestAlarm(): Promise<void> {
  return serial(async () => {
    if (!isAndroid()) return;
    await clear();
  });
}

/** Si el permiso de notificaciones está dado (sin pedirlo). */
export async function restAlarmPermission(): Promise<boolean> {
  if (!isAndroid()) return true;
  return (await Notifications.getPermissionsAsync()).granted;
}
