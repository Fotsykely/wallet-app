import { create } from 'zustand';

export type Snack = { message: string; action?: { label: string; run: () => void } };

type SnackbarState = {
  /** `key` tells two identical messages apart, so each one gets its full delay. */
  snack: (Snack & { key: number }) | null;
  show: (snack: Snack) => void;
  hide: () => void;
};

let lastKey = 0;

export const useSnackbar = create<SnackbarState>((set) => ({
  snack: null,
  show: (snack) => set({ snack: { ...snack, key: ++lastKey } }),
  hide: () => set({ snack: null }),
}));
