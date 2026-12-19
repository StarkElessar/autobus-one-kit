import type { ReactNode } from 'react';

import { type Toast, toastQueue } from '#internal/toast-queue';

export const ToastKind = {
	Success: 'success',
	Error: 'error',
	Warning: 'warning',
	Info: 'info'
} as const;

export type ToastKind = typeof ToastKind[keyof typeof ToastKind];

export interface ToastOptions {
	kind: ToastKind;
	/** Текст или разметка React, например со ссылкой. Строка с HTML показывается как текст. */
	content: ReactNode;
	/**
	 * Через сколько миллисекунд уведомление исчезнет. `null` оставляет его, пока не закроют.
	 * @default 5000
	 */
	duration?: number | null | undefined;
}

/** Показывает уведомление справа сверху. Возвращает функцию, которая его закрывает. */
export const showToast = ({ kind, content, duration = 5000 }: ToastOptions): () => void => {
	const close = () => {
		toastQueue.remove(toast);
	};

	const toast: Toast = {
		kind,
		content,
		closeAt: duration === null ? null : Date.now() + duration,
		close,
		drop: (error) => {
			if (error) {
				console.error(error);
			}
		}
	};

	toastQueue.add(toast);

	return close;
};
