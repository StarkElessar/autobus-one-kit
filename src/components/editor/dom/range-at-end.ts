import { isElement } from './is-element';
import { isLayoutText } from './is-layout-text';
import { isLeafBlock } from './is-leaf-block';

/** Место в конце текста, когда курсора ещё не было: в последнем абзаце, а после списка или таблицы под ними. */
export const rangeAtEnd = (root: HTMLElement): Range => {
	const range = document.createRange();
	let last = root.lastChild;

	while (last && (isLayoutText(last) || last instanceof Comment)) {
		last = last.previousSibling;
	}

	const place = isLeafBlock(last) ? last : root;
	range.selectNodeContents(place);

	// перенос в конце строки только держит её открытой
	if (isElement(place.lastChild, 'BR')) {
		range.setEndBefore(place.lastChild);
	}

	range.collapse(false);

	return range;
};
