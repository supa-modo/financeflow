export type Toast = { id: number; message: string; action?: { label: string; run: () => void } };
let listener: ((toast: Toast) => void) | undefined;
let count = 0;
export const onToast = (next: typeof listener) => { listener = next; return () => { if (listener === next) listener = undefined; }; };
export const toast = (message: string, action?: Toast["action"]) => listener?.({ id: (count += 1), message, action });
