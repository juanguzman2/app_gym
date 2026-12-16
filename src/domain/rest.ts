/**
 * Descanso entre series: cuándo avisar y qué decir.
 *
 * Dos avisos con sonido de alarma: "prepárate" cuando queda el 20 % del
 * descanso y "¡A entrenar!" al terminar. Mientras tanto, la cuenta regresiva
 * se ve en la barra de notificaciones.
 */

/** Parte final del descanso en la que llega el aviso de prepararse. */
export const PREPARE_FRACTION = 0.2;

/**
 * Si al 20 % le quedan menos segundos que esto, no hay aviso de prepararse:
 * quedaría casi encima del de empezar.
 */
export const MIN_PREPARE_SECONDS = 3;

export const REST_OPTIONS_SECONDS = [90, 120, 180] as const;

export type RestAlertKind = 'preparate' | 'empieza';

/** Qué sigue después del descanso, para el texto de los avisos. */
export interface RestContext {
  exerciseName: string;
  /** Número de la serie que sigue (la que se acaba de guardar + 1). */
  nextSet: number;
  targetSets: number;
}

export interface RestAlert {
  kind: RestAlertKind;
  /** Segundos desde que empieza el descanso. */
  afterSeconds: number;
  title: string;
  body: string;
}

export type RestPhase = 'descansando' | 'preparate' | 'terminado';

/** 95 → "1:35" */
export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.ceil(total));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 24 → "24 s"; 72 → "1:12 min" */
function formatLeft(seconds: number): string {
  return seconds < 60 ? `${seconds} s` : `${formatSeconds(seconds)} min`;
}

/**
 * Segundos que quedan cuando llega el aviso de prepararse (el 20 % del
 * descanso, redondeado), o null si el descanso es tan corto que no hay aviso.
 */
export function prepareSecondsLeft(totalSeconds: number): number | null {
  if (!(totalSeconds > 0)) return null;
  const left = Math.round(totalSeconds * PREPARE_FRACTION);
  return left >= MIN_PREPARE_SECONDS && left < totalSeconds ? left : null;
}

/** "Press banca · serie 3 de 4", o que sigue otro ejercicio si ya completó las series. */
export function nextUpText(context: RestContext | null): string {
  if (context === null) return 'Siguiente serie';
  if (context.nextSet <= context.targetSets) {
    return `${context.exerciseName} · serie ${context.nextSet} de ${context.targetSets}`;
  }
  return `Terminaste ${context.exerciseName}: sigue el próximo ejercicio`;
}

/** Los avisos del descanso, en orden. */
export function restAlerts(totalSeconds: number, context: RestContext | null): RestAlert[] {
  if (!(totalSeconds > 0)) return [];
  const next = nextUpText(context);
  const alerts: RestAlert[] = [];
  const left = prepareSecondsLeft(totalSeconds);
  if (left !== null) {
    alerts.push({
      kind: 'preparate',
      afterSeconds: totalSeconds - left,
      title: `Prepárate · quedan ${formatLeft(left)}`,
      body: `Sigue: ${next}`,
    });
  }
  alerts.push({ kind: 'empieza', afterSeconds: totalSeconds, title: '¡A entrenar!', body: next });
  return alerts;
}

/** En qué parte del descanso va, para el color de la barra. */
export function restPhase(remainingSeconds: number, totalSeconds: number): RestPhase {
  if (remainingSeconds <= 0) return 'terminado';
  const left = prepareSecondsLeft(totalSeconds);
  return left !== null && remainingSeconds <= left ? 'preparate' : 'descansando';
}

/** Texto de la notificación con la cuenta regresiva. */
export function restCountdownText(context: RestContext | null): { title: string; body: string } {
  return { title: 'Descanso', body: `Sigue: ${nextUpText(context)}` };
}
