import { deleteTable } from './delete-table';
import { findTableCell } from './find-table-cell';
import { getSelectedCells } from './get-selected-cells';
import { getTableCols } from './get-table-cols';
import { placeCaret } from './place-caret';
import { setSpan } from './set-span';
import { readTableGrid } from './table-grid';

const deleteColumn = (table: HTMLTableElement, index: number): void => {
	const { cells, columns } = readTableGrid(table);
	getTableCols(table, columns)[index]?.remove();

	for (const cell of new Set(cells.map((row) => row[index]))) {
		if (!cell) {
			continue;
		}

		if (cell.colSpan > 1) {
			setSpan(cell, 'colspan', cell.colSpan - 1);
		}
		else {
			cell.remove();
		}
	}
};

/** Удаляет столбцы, которые задевает выделение. Без столбцов таблицы не остаётся. */
export const deleteTableColumn = (root: HTMLElement, range: Range): void => {
	const place = findTableCell(root, range);

	if (!place) {
		return;
	}

	const { table, cell } = place;
	const { cells, columns } = readTableGrid(table);
	const rowIndex = cells.findIndex((row) => row.includes(cell));
	const selected = getSelectedCells(root, range).map((item) => {
		const row = cells.find((line) => line.includes(item)) ?? [];

		// у объединённой удаляется столбец, с которого она начинается
		return row.indexOf(item);
	});
	const indexes = [...new Set(selected)].sort((first, second) => second - first);

	if (indexes.length >= columns) {
		deleteTable(root, range);

		return;
	}

	for (const index of indexes) {
		deleteColumn(table, index);
	}

	const left = readTableGrid(table);

	left.rows.forEach((row, index) => {
		// строка короче других могла остаться без ячеек
		if (!left.cells[index]?.some(Boolean)) {
			row.remove();
		}
	});

	const line = left.cells[rowIndex] ?? [];
	const target = line[Math.min(...indexes)] ?? line[line.length - 1] ?? table.rows[0]?.cells[0];

	if (target) {
		placeCaret(range, target, 'start');
	}
};
