import { createFiller } from './create-filler';
import { deleteSelection } from './delete-selection';
import { findBlock } from './find-block';
import { hasContent } from './has-content';
import { isBlock } from './is-block';

/** Есть ли дальше в этой же строке или под ней что-то строчное: тогда перенос виден и без заготовки. */
const hasInlineAfter = (root: HTMLElement, node: Node): boolean => {
	const block = findBlock(root, node);

	for (let current: Node | null = node; current && current !== block; current = current.parentNode) {
		for (let next = current.nextSibling; next; next = next.nextSibling) {
			if (hasContent(next)) {
				return !isBlock(next);
			}
		}
	}

	return false;
};

/** Перенос строки. */
export const insertLineBreak = (root: HTMLElement, range: Range): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	deleteSelection(root, range);

	const mark = document.createElement('br');
	range.insertNode(mark);

	if (!hasInlineAfter(root, mark)) {
		mark.after(createFiller());
	}

	// пустой текст остаётся, когда курсор стоял на краю узла
	for (const side of [mark.previousSibling, mark.nextSibling]) {
		if (side instanceof Text && side.data === '') {
			side.remove();
		}
	}

	const { nextSibling: next } = mark;

	if (next instanceof Text) {
		range.setStart(next, 0);
	}
	else {
		range.setStartAfter(mark);
	}

	range.collapse(true);
};
