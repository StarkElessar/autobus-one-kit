import { isElement } from './is-element';

/** Пункт стоит в списке, вложенном в другой список. */
export const isNestedItem = (root: HTMLElement, item: HTMLElement): boolean => {
	const outer = item.parentElement?.parentElement;

	// Word и старые редакторы кладут список прямо в список, мимо пункта
	return outer !== root && root.contains(outer ?? null) && isElement(outer, 'LI', 'UL', 'OL');
};
