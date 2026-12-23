import { createFiller } from './create-filler';
import { deleteSelection } from './delete-selection';
import { findAncestor } from './find-ancestor';
import { findChild } from './find-child';
import { getLineBlock } from './get-line-block';
import { hasContent } from './has-content';
import { hasContentBeside } from './has-content-beside';
import { isBlank } from './is-blank';
import { isElement } from './is-element';
import { placeCaret } from './place-caret';
import { splitAt } from './split-at';

/** Пустая таблица во всю ширину с равными столбцами. */
const createTable = (columns: number, rows: number): HTMLTableElement => {
	const table = document.createElement('table');
	const share = (100 / columns).toFixed(2);
	table.style.width = '100%';

	for (let row = 0; row < rows; row += 1) {
		const line = table.insertRow();

		for (let column = 0; column < columns; column += 1) {
			const cell = line.insertCell();
			cell.style.width = `${share}%`;
			cell.append(createFiller());
		}
	}

	return table;
};

const createLine = (): HTMLParagraphElement => {
	const line = document.createElement('p');
	line.append(createFiller());

	return line;
};

/** Две таблицы подряд выглядят одной, и курсор между ними не поставить: разделяет их пустая строка. */
const keepApart = (table: HTMLTableElement): void => {
	for (const [side, place] of [['previousSibling', 'before'], ['nextSibling', 'after']] as const) {
		let neighbor = table[side];

		while (neighbor && !hasContent(neighbor)) {
			neighbor = neighbor[side];
		}

		if (isElement(neighbor, 'TABLE')) {
			table[place](createLine());
		}
	}
};

/** Делит содержимое пункта у курсора и ставит таблицу между частями, но не ниже вложенного списка. Сам пункт не делится. */
const insertIntoItem = (item: HTMLElement, range: Range, table: HTMLTableElement): void => {
	const { startContainer, startOffset } = range;
	const child = findChild(item, startContainer);

	if (child) {
		const right = child instanceof Text ? child.splitText(startOffset) : splitAt(child as HTMLElement, startContainer, startOffset);
		right.before(table);

		for (const side of [child, right]) {
			if (side instanceof Text ? side.data === '' : isBlank(side as HTMLElement)) {
				side.remove();
			}
		}
	}
	else {
		item.insertBefore(table, item.childNodes[startOffset] ?? null);
	}

	// таблица и так начинается с новой строки
	if (isElement(table.nextSibling, 'BR')) {
		table.nextSibling.remove();
	}
};

/** Ставит таблицу на место курсора, абзац делится вокруг неё. */
export const insertTable = (root: HTMLElement, range: Range, columns: number, rows: number): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	deleteSelection(root, range);

	const table = createTable(columns, rows);
	const caption = findAncestor(root, range.startContainer, 'CAPTION');
	const block = caption ?? getLineBlock(root, range);

	if (caption) {
		// в подписи таблице стоять нельзя
		caption.closest('table')?.after(table);
	}
	else if (isElement(block, 'LI')) {
		insertIntoItem(block, range, table);
	}
	else {
		const right = splitAt(block, range.startContainer, range.startOffset);
		block.after(table);

		for (const side of [block, right]) {
			if (isBlank(side)) {
				side.remove();
			}
		}
	}

	keepApart(table);

	if (!hasContentBeside(root, table, 'nextSibling')) {
		// ниже таблицы не осталось места, где писать дальше
		root.append(createLine());
	}

	placeCaret(range, table, 'start');
};
