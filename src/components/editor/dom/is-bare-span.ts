import { isElement } from './is-element';

/** Обёртка, которая больше ничего не задаёт. */
export const isBareSpan = (element: HTMLElement): boolean => {
	if (element.getAttribute('style')?.trim() === '') {
		element.removeAttribute('style');
	}

	return isElement(element, 'SPAN', 'FONT') && element.attributes.length === 0;
};
