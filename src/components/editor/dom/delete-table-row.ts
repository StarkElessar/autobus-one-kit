import { deleteTable } from './delete-table';
import { findTableCell } from './find-table-cell';
import { getSelectedCells } from './get-selected-cells';
import { placeCaret } from './place-caret';
import { setSpan } from './set-span';
import { readTableGrid } from './table-grid';

const deleteRow = (table: HTMLTableElement, row: HTMLTableRowElement): void => {
	const { rows, cells } = readTableGrid(table);
	const index = rows.indexOf(row);
	const line = cells[index] ?? [];
	const nextLine = cells[index + 1] ?? [];

	for (const cell of new Set(line)) {
		if (!cell) {
			continue;
		}

		const isLonger = nextLine.includes(cell);

		if (cell.parentNode === row && isLonger) {
			// объединённая начиналась здесь: переезжает строкой ниже, на своё место
			const column = nextLine.indexOf(cell);
			const after = nextLine.slice(column).find((other) => other !== cell && other?.parentNode === rows[index + 1]);
			rows[index + 1]?.insertBefore(cell, after ?? null);
		}

		if (cell.rowSpan > 1 && (cell.parentNode !== row || isLonger)) {
			setSpan(cell, 'rowspan', cell.rowSpan - 1);
		}
	}

	const { parentElement: section } = row;
	row.remove();

	if (section && section !== table && section.children.length === 0) {
		section.remove();
	}
};

/** Удаляет строки, которые задевает выделение. Без строк таблицы не остаётся. */
export const deleteTableRow = (root: HTMLElement, range: Range): void => {
	const place = findTableCell(root, range);

	if (!place) {
		return;
	}

	const { table, cell } = place;
	const { rows, cells } = readTableGrid(table);
	const selected = new Set(getSelectedCells(root, range).map((item) => item.closest('tr')));
	const first = rows.findIndex((row) => selected.has(row));
	const column = cells[first]?.indexOf(cell) ?? 0;

	if (rows.every((row) => selected.has(row))) {
		deleteTable(root, range);

		return;
	}

	for (const row of rows.filter((item) => selected.has(item)).reverse()) {
		deleteRow(table, row);
	}

	const left = readTableGrid(table).cells;
	const line = left[Math.min(first, left.length - 1)] ?? [];
	const target = line[column] ?? line[line.length - 1];

	if (target) {
		placeCaret(range, target, 'start');
	}
};
