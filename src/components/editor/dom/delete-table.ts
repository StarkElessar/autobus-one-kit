import { createFiller } from './create-filler';
import { findTableCell } from './find-table-cell';
import { hasContent } from './has-content';
import { placeCaret } from './place-caret';

/** Убирает таблицу. Курсор встаёт в начало того, что ниже, а если там ничего нет, в конец того, что выше. */
export const deleteTable = (root: HTMLElement, range: Range): void => {
	const place = findTableCell(root, range);

	if (!place) {
		return;
	}

	const { table } = place;
	let next = table.nextSibling;
	let previous = table.previousSibling;

	while (next && !hasContent(next)) {
		next = next.nextSibling;
	}

	while (previous && !hasContent(previous)) {
		previous = previous.previousSibling;
	}

	if (next ?? previous) {
		table.remove();
	}
	else {
		const paragraph = document.createElement('p');
		paragraph.append(createFiller());
		table.replaceWith(paragraph);
		next = paragraph;
	}

	if (next) {
		placeCaret(range, next, 'start');
	}
	else if (previous) {
		placeCaret(range, previous, 'end');
	}
};
