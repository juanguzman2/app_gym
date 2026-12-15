import { create } from 'zustand';

export const REST_OPTIONS_SECONDS = [90, 120, 180] as const;

interface RestTimerState {
  /** Duración elegida para el próximo descanso. */
  seconds: number;
  /** Momento (ms) en que termina el descanso en curso, o null. */
  endsAt: number | null;
  start: (seconds?: number) => void;
  stop: () => void;
  choose: (seconds: number) => void;
}

export const useRestTimer = create<RestTimerState>((set, get) => ({
  seconds: 120,
  endsAt: null,
  start: (seconds) => {
    const s = seconds ?? get().seconds;
    set({ seconds: s, endsAt: Date.now() + s * 1000 });
  },
  stop: () => set({ endsAt: null }),
  choose: (seconds) => set({ seconds }),
}));

/** 95 → "1:35" */
export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.ceil(total));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
