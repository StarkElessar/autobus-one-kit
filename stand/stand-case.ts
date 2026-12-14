import type { ReactNode } from 'react';

import type { AcceptedDifferences } from './diff-styles';

export const StandState = {
	Normal: 'normal',
	Hover: 'hover',
	Active: 'active',
	Focus: 'focus'
} as const;

export type StandState = typeof StandState[keyof typeof StandState];

export interface StandCase {
	/** Латиницей: имя попадает в атрибут страницы и в имя снимка. */
	name: string;
	/** Разметка, которую строит Kendo. */
	referenceHtml: string;
	render: () => ReactNode;
	/** Селектор элемента, стили которого сравниваются, у каждой стороны свой. */
	target: { reference: string; kit: string };
	states: readonly StandState[];
	/** Видимые отличия записать и в docs/behavior. */
	accepted: AcceptedDifferences;
}

declare global {
	interface Window {
		/** Список для compare.ts: сам он TSX прочитать не может. */
		standCases?: readonly Pick<StandCase, 'name' | 'target' | 'states' | 'accepted'>[];
	}
}
