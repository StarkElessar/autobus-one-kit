import { createFiller } from './create-filler';
import { deleteSelection } from './delete-selection';
import { fillEmpty } from './fill-empty';
import { getLineBlock } from './get-line-block';
import { hasContent } from './has-content';
import { isBlank } from './is-blank';
import { isElement } from './is-element';
import { liftItem } from './lift-item';
import { markFiller } from './mark-filler';
import { placeCaret } from './place-caret';
import { splitAt } from './split-at';
import { unwrap } from './unwrap';

/** Новый абзац, а в списке новый пункт. Из пустого пункта выходит из списка. */
export const insertParagraph = (root: HTMLElement, range: Range): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	deleteSelection(root, range);

	const block = getLineBlock(root, range);

	if (isElement(block, 'LI') && isBlank(block)) {
		const [first] = liftItem(root, block);

		if (first) {
			markFiller(first);
			placeCaret(range, first, 'start');
		}

		return;
	}

	const right = splitAt(block, range.startContainer, range.startOffset);
	let next = right;

	if (!hasContent(right)) {
		// с конца ссылки она в новый абзац не переходит
		for (const link of right.querySelectorAll('a')) {
			unwrap(link);
		}

		if (/^H[1-6]$/.test(right.tagName)) {
			next = document.createElement('p');
			next.append(...right.childNodes);
			right.replaceWith(next);
		}
	}

	fillEmpty(block);
	fillEmpty(next);

	// своей строки у пункта нет, один вложенный список: курсор ушёл бы в него
	if (isElement([...next.childNodes].find(hasContent), 'UL', 'OL')) {
		next.prepend(createFiller());
	}

	placeCaret(range, next, 'start');
	root.normalize();
};
