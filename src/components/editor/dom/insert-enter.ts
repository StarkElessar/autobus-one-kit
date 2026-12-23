import { findAncestor } from './find-ancestor';
import { insertLineBreak } from './insert-line-break';
import { insertParagraph } from './insert-paragraph';
import { isElement } from './is-element';

/** Enter: в тексте перенос строки, в списке новый пункт. С Shift наоборот. */
export const insertEnter = (root: HTMLElement, range: Range, isShiftHeld: boolean): void => {
	// таблица внутри пункта: в её ячейке нового пункта не бывает
	const isInItem = isElement(findAncestor(root, range.startContainer, 'LI', 'TD', 'TH', 'CAPTION'), 'LI');

	if (isInItem === isShiftHeld) {
		insertLineBreak(root, range);
	}
	else {
		insertParagraph(root, range);
	}
};
