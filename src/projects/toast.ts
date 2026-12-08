import {reactive} from 'vue';

export type Toast = {id: number; text: string; error?: boolean; action?: {label: string; run: () => void}};

export const toasts = reactive<Toast[]>([]);
let counter = 0;

export function dismissToast(id: number) {
    const index = toasts.findIndex((t) => t.id === id);
    if (index !== -1) toasts.splice(index, 1);
}

export function showToast(text: string, options: Omit<Toast, 'id' | 'text'> = {}) {
    const id = ++counter;
    toasts.push({id, text, ...options});
    setTimeout(() => dismissToast(id), options.action || options.error ? 8000 : 2500);
}
