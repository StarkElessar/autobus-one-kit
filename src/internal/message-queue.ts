import type { ReactNode } from 'react';

import { createQueue } from './queue';

interface MessageButton {
	/** Ключ словаря вместо текста: язык знает только `KitProvider`. */
	text: string | { key: 'ok' | 'yes' | 'cancel' };
	onClick: () => void;
}

export interface Message {
	title: ReactNode;
	content?: ReactNode;
	icon?: 'warning' | 'error' | 'success' | 'info' | 'question' | undefined;
	/** Первая кнопка главная. */
	buttons: readonly MessageButton[];
	/** На какой кнопке стоит фокус. */
	focusIndex: number;
	/** Esc и клик мимо. Без него сообщение закрывают только кнопки. */
	onDismiss?: (() => void) | undefined;
	drop: (error: Error | null) => void;
}

export const messageQueue = createQueue<Message>();
