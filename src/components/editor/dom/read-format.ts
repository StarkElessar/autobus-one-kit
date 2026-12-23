import type { EditorFormat } from './dom-types';
import { isElement } from './is-element';

const readers: Record<EditorFormat, (element: HTMLElement) => boolean | null> = {
	bold: (element) => {
		const { fontWeight } = element.style;

		if (fontWeight !== '') {
			return /^bold/.test(fontWeight) || Number(fontWeight) >= 600;
		}

		return isElement(element, 'STRONG', 'B') || null;
	},
	italic: (element) => {
		const { fontStyle } = element.style;

		if (fontStyle !== '') {
			return fontStyle !== 'normal';
		}

		return isElement(element, 'EM', 'I') || null;
	},
	underline: (element) => {
		const { textDecorationLine, textDecoration } = element.style;

		return isElement(element, 'U') || /underline/.test(textDecorationLine || textDecoration) || null;
	}
};

/** Что говорит об оформлении сам элемент: `null`, если ничего. */
export const readFormat = (element: HTMLElement, format: EditorFormat): boolean | null => readers[format](element);
