type ToastType = 'success' | 'error';

interface ToastMessage {
  text: string;
  type: ToastType;
}

type Listener = (msg: ToastMessage) => void;

const listeners: Listener[] = [];

export function subscribeToast(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}

export function showToast(text: string, type: ToastType = 'success'): void {
  listeners.forEach(fn => fn({ text, type }));
}
