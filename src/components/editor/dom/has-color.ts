import type { EditorColor } from './dom-types';

/** Цвет задан у самого элемента, стилем или старым атрибутом `<font color>`. */
export const hasColor = (element: HTMLElement, property: EditorColor): boolean => (
	element.style.getPropertyValue(property) !== '' || property === 'color' && element.tagName === 'FONT' && element.hasAttribute('color')
);
