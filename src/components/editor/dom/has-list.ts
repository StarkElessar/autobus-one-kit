import type { EditorListKind } from './dom-types';
import { findAncestor } from './find-ancestor';
import { getSelectedTexts } from './get-selected-texts';

/** Всё выделенное стоит в пунктах списков этого вида. */
export const hasList = (root: HTMLElement, range: Range, kind: EditorListKind): boolean => {
	if (!root.contains(range.commonAncestorContainer)) {
		return false;
	}

	const isInList = (node: Node) => findAncestor(root, node, 'LI')?.parentElement?.localName === kind;

	if (isInList(range.commonAncestorContainer)) {
		return true;
	}

	const texts = range.collapsed ? [] : getSelectedTexts(range);

	return texts.length > 0 && texts.every(({ text }) => isInList(text));
};
