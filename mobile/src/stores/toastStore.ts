import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error';

interface ToastPayload {
  message: string;
  kind?: ToastKind;
  durationMs?: number;
}

interface ToastState {
  id: number;
  visible: boolean;
  message: string;
  kind: ToastKind;
  durationMs: number;
  showToast: (payload: ToastPayload) => void;
  hideToast: () => void;
}

export const useToastStore = create<ToastState>((set, get) => ({
  id: 0,
  visible: false,
  message: '',
  kind: 'info',
  durationMs: 2400,
  showToast: ({ message, kind = 'info', durationMs = 2400 }) => {
    const nextId = get().id + 1;
    set({
      id: nextId,
      visible: true,
      message,
      kind,
      durationMs,
    });
  },
  hideToast: () => {
    set({ visible: false });
  },
}));
