import { renameAttribute } from '#internal/html/rename-attribute';

import { caretMark } from './dom-types';
import { dropCaretMarks } from './drop-caret-marks';
import { findBlock } from './find-block';
import { findContentBeside } from './find-content-beside';
import { isBlock } from './is-block';
import { isEmptyContent } from './is-empty-content';

const serviceSelector = '[data-editor-filler], [data-editor-src], [data-editor-upload]';

const settleFiller = (root: HTMLElement, filler: HTMLElement): void => {
	const block = findBlock(root, filler);
	const previous = findContentBeside(block, filler, 'previousSibling');
	const next = findContentBeside(block, filler, 'nextSibling');

	if (filler.dataset['editorFiller'] === 'hidden') {
		filler.remove();

		return;
	}

	// строка так и осталась пустой: перенос в ней настоящий
	if (!previous || isBlock(previous) || next && !isBlock(next)) {
		filler.removeAttribute('data-editor-filler');

		return;
	}

	let { parentElement: parent } = filler;
	filler.remove();

	while (parent && parent !== block && !parent.hasChildNodes()) {
		const { parentElement } = parent;
		parent.remove();
		parent = parentElement;
	}
};

/** HTML без всего, что редактор добавил для себя. Без текста и картинок это пустая строка. */
export const readHtml = (root: HTMLElement): string => {
	if (isEmptyContent(root)) {
		return '';
	}

	if (!root.textContent.includes(caretMark) && root.querySelector(serviceSelector) === null) {
		return root.innerHTML;
	}

	const copy = root.cloneNode(true) as HTMLElement;

	for (const image of copy.querySelectorAll('[data-editor-upload]')) {
		image.remove();
	}

	for (const frame of copy.querySelectorAll('[data-editor-src]')) {
		renameAttribute(frame, 'data-editor-src', 'src');
	}

	dropCaretMarks(copy);

	for (const filler of copy.querySelectorAll<HTMLElement>('[data-editor-filler]')) {
		settleFiller(copy, filler);
	}

	return copy.innerHTML;
};
