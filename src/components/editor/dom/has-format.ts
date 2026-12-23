import type { EditorFormat } from './dom-types';
import { getSelectedTexts } from './get-selected-texts';
import { isFormatted } from './is-formatted';

/** Всё выделенное оформлено. Для курсора: так будет выглядеть то, что напечатают. */
export const hasFormat = (root: HTMLElement, range: Range, format: EditorFormat): boolean => {
	if (!root.contains(range.commonAncestorContainer)) {
		return false;
	}

	if (range.collapsed) {
		return isFormatted(root, range.startContainer, format);
	}

	const texts = getSelectedTexts(range);

	return texts.length > 0 && texts.every(({ text }) => isFormatted(root, text, format));
};
