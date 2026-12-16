import { create } from 'zustand';

import type { RestContext } from '../domain/rest';
import { cancelRestAlarm, scheduleRestAlarm, type RestAlarmStatus } from '../notifications/restAlarm';

export { formatSeconds, REST_OPTIONS_SECONDS } from '../domain/rest';

interface RestTimerState {
  /** Duración elegida para el próximo descanso. */
  seconds: number;
  /** Momento (ms) en que termina el descanso en curso, o null. */
  endsAt: number | null;
  /** Duración del descanso en curso (para saber cuándo es el 20 % final). */
  total: number;
  /** Qué sigue después del descanso (texto de los avisos). */
  context: RestContext | null;
  /** Si los avisos quedaron programados; null mientras no se sabe. */
  alarm: RestAlarmStatus | null;
  /** Empieza un descanso con la duración elegida. */
  start: (context?: RestContext | null) => void;
  /** Vuelve a empezar el descanso en curso, con lo mismo que seguía. */
  restart: () => void;
  stop: () => void;
  choose: (seconds: number) => void;
}

export const useRestTimer = create<RestTimerState>((set, get) => {
  const begin = (context: RestContext | null) => {
    const total = get().seconds;
    const endsAt = Date.now() + total * 1000;
    set({ endsAt, total, context });
    scheduleRestAlarm({ endsAt, totalSeconds: total, context })
      .then((alarm) => {
        // Si mientras tanto se paró o empezó otro descanso, no pisar su estado.
        if (get().endsAt === endsAt) set({ alarm });
      })
      .catch(() => undefined);
  };

  return {
    seconds: 120,
    endsAt: null,
    total: 120,
    context: null,
    alarm: null,
    start: (context = null) => begin(context),
    restart: () => begin(get().context),
    stop: () => {
      set({ endsAt: null });
      cancelRestAlarm().catch(() => undefined);
    },
    choose: (seconds) => set({ seconds }),
  };
});
