import type { EditorTextStyle } from './dom-types';
import { isElement } from './is-element';

/** То же самое в старом теге `<font>`. */
export const fontAttributes: Partial<Record<EditorTextStyle, string>> = { 'color': 'color', 'font-family': 'face', 'font-size': 'size' };

/** Значение задано у самого элемента, стилем или старым атрибутом. */
export const hasTextStyle = (element: HTMLElement, property: EditorTextStyle): boolean => (
	element.style.getPropertyValue(property) !== ''
	|| isElement(element, 'FONT') && element.hasAttribute(fontAttributes[property] ?? '')
);
