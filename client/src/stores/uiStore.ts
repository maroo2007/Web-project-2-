import { create } from 'zustand';

export type ToastTone = 'info' | 'ok' | 'bad';

export interface Toast {
  id: string;
  title: string;
  message?: string;
  tone: ToastTone;
}

interface UiState {
  toasts: Toast[];
  /** True while a request is retrying because the API is waking from sleep. */
  waking: boolean;
  toast: (t: Omit<Toast, 'id' | 'tone'> & { tone?: ToastTone }) => void;
  dismiss: (id: string) => void;
  setWaking: (v: boolean) => void;
}

let seq = 0;

export const useUiStore = create<UiState>((set, get) => ({
  toasts: [],
  waking: false,
  toast: ({ tone = 'info', ...t }) => {
    const id = `t${++seq}`;
    set({ toasts: [...get().toasts.slice(-3), { id, tone, ...t }] });
    window.setTimeout(() => get().dismiss(id), tone === 'bad' ? 8000 : 5500);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  setWaking: (waking) => set({ waking }),
}));

export const toast = (t: Parameters<UiState['toast']>[0]) => useUiStore.getState().toast(t);
