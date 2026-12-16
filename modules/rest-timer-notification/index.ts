import { requireOptionalNativeModule } from 'expo';

/** Módulo nativo local (modules/rest-timer-notification/android). */
interface RestTimerNotificationNative {
  show(endsAtMillis: number, title: string, body: string): boolean;
  hide(): void;
  canShowInStatusBar(): boolean;
}

// null fuera de una compilación nativa (tests, o si falta compilar con prebuild).
const native = requireOptionalNativeModule<RestTimerNotificationNative>('RestTimerNotification');

/** Muestra la cuenta regresiva hasta `endsAtMillis` en la barra de notificaciones. */
export function showRestCountdown(endsAtMillis: number, title: string, body: string): boolean {
  return native?.show(endsAtMillis, title, body) ?? false;
}

export function hideRestCountdown(): void {
  native?.hide();
}

/** Si se puede mostrar junto a la hora (Android 16); null si el módulo no está. */
export function canShowRestCountdownInStatusBar(): boolean | null {
  return native ? native.canShowInStatusBar() : null;
}
