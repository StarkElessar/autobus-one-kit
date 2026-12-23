import { cloneCell } from './clone-cell';
import { dropEmptyStyle } from './drop-empty-style';
import { findTableCell } from './find-table-cell';
import { fitColumnWidths } from './fit-column-widths';
import { getTableCols } from './get-table-cols';
import { setSpan } from './set-span';
import { readTableGrid } from './table-grid';

/** Добавляет столбец слева или справа от ячейки с курсором. Ячейка, объединённая через новый столбец, растягивается. */
export const insertTableColumn = (root: HTMLElement, range: Range, side: 'left' | 'right'): void => {
	const place = findTableCell(root, range);

	if (!place) {
		return;
	}

	const { cells, columns } = readTableGrid(place.table);
	const line = cells.find((cellsInRow) => cellsInRow.includes(place.cell)) ?? [];
	const index = side === 'left' ? line.indexOf(place.cell) : line.lastIndexOf(place.cell);
	const col = getTableCols(place.table, columns)[index];
	const seen = new Set<HTMLTableCellElement>();
	const where = side === 'left' ? 'before' : 'after';

	for (const row of cells) {
		const cell = row[index];

		// объединённая по вертикали уже получила соседку, а короткая строка так короткой и остаётся
		if (!cell || seen.has(cell)) {
			continue;
		}

		seen.add(cell);

		if (row[side === 'left' ? index - 1 : index + 1] === cell) {
			setSpan(cell, 'colspan', cell.colSpan + 1);
		}
		else {
			const copy = cloneCell(cell);

			if (cell.colSpan > 1) {
				// ширина нескольких столбцов одному не годится
				copy.removeAttribute('colspan');
				copy.removeAttribute('width');
				copy.style.removeProperty('width');
				dropEmptyStyle(copy);
			}

			cell[where](copy);
		}
	}

	col?.[where](col.cloneNode(false));
	fitColumnWidths(place.table);
};
