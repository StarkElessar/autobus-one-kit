import type { EditorAlign } from './dom-types';
import { findImage } from './find-image';
import { getSelectedNodes } from './get-selected-nodes';
import { readBlockAlign } from './read-block-align';
import { readImageAlign } from './read-image-align';

const readAlign = (root: HTMLElement, node: Node): EditorAlign | null => {
	for (let current: Node | null = node; current && current !== root; current = current.parentNode) {
		const own = current instanceof HTMLElement ? readBlockAlign(current) : null;

		if (own) {
			return own;
		}
	}

	return null;
};

/** Всё выделенное выровнено так. */
export const hasAlign = (root: HTMLElement, range: Range, align: EditorAlign): boolean => {
	const image = findImage(root, range);

	if (image && align !== 'justify') {
		return readImageAlign(image) === align;
	}

	const nodes = getSelectedNodes(root, range);

	return nodes.length > 0 && nodes.every((node) => readAlign(root, node) === align);
};
