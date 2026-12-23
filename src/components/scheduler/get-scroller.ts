import type { RefObject } from 'react';

/** Область прокрутки вокруг сетки. Её собственный ref при первом показе ставится позже эффектов сетки. */
export const getScroller = (gridRef: RefObject<HTMLElement | null>) =>
	gridRef.current?.closest<HTMLElement>('[data-scheduler-scroller]') ?? null;
