import { findAncestor } from './find-ancestor';
import { isElement } from './is-element';

/** Пункт списка, который двигает отступ. Текст в ячейке двигается сам, даже если таблица стоит в списке. */
export const getIndentItem = (root: HTMLElement, node: Node): HTMLElement | null => {
	const own = findAncestor(root, node, 'LI', 'TD', 'TH');

	return isElement(own, 'LI') ? own : null;
};
