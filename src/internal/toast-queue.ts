import type { ReactNode } from 'react';

import { createQueue } from './queue';

export interface Toast {
	kind: 'success' | 'error' | 'warning' | 'info';
	content: ReactNode;
	/** Когда закрыть, `null` никогда. Время, а не длительность: другой `KitProvider` не начнёт отсчёт заново. */
	closeAt: number | null;
	close: () => void;
	drop: (error: Error | null) => void;
}

export const toastQueue = createQueue<Toast>();
