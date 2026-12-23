import type { EditorFormat } from './dom-types';
import { isElement } from './is-element';

const readShift = (element: HTMLElement, value: string, tag: string): boolean | null => {
	const { verticalAlign } = element.style;

	if (verticalAlign !== '') {
		return verticalAlign === value;
	}

	// другой индекс это тоже ответ: внутри нижнего верхнего уже нет
	return isElement(element, 'SUB', 'SUP') ? element.tagName === tag : null;
};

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
	},
	strikethrough: (element) => {
		const { textDecorationLine, textDecoration } = element.style;

		return isElement(element, 'S', 'STRIKE', 'DEL') || /line-through/.test(textDecorationLine || textDecoration) || null;
	},
	subscript: (element) => readShift(element, 'sub', 'SUB'),
	superscript: (element) => readShift(element, 'super', 'SUP')
};

/** Что говорит об оформлении сам элемент: `null`, если ничего. */
export const readFormat = (element: HTMLElement, format: EditorFormat): boolean | null => readers[format](element);
