import { cloneCell } from './clone-cell';
import { findTableCell } from './find-table-cell';
import { setSpan } from './set-span';
import { readTableGrid } from './table-grid';

/** Добавляет строку над ячейкой с курсором или под ней. Ячейка, объединённая через новую строку, растягивается. */
export const insertTableRow = (root: HTMLElement, range: Range, side: 'above' | 'below'): void => {
	const place = findTableCell(root, range);

	if (!place) {
		return;
	}

	const { rows, cells } = readTableGrid(place.table);
	const own = cells.flatMap((line, index) => line.includes(place.cell) ? index : []);
	const index = side === 'above' ? own[0] : own[own.length - 1];
	const row = index === undefined ? undefined : rows[index];

	if (index === undefined || !row) {
		return;
	}

	const neighbours = cells[side === 'above' ? index - 1 : index + 1] ?? [];
	const added = row.cloneNode(false) as HTMLTableRowElement;
	added.removeAttribute('id');

	for (const cell of new Set(cells[index])) {
		if (!cell) {
			continue;
		}

		// ноль значит «до конца»: такая ячейка растянется сама, и под последней строкой тоже
		if (neighbours.includes(cell) || side === 'below' && cell.rowSpan === 0) {
			if (cell.rowSpan > 0) {
				setSpan(cell, 'rowspan', cell.rowSpan + 1);
			}
		}
		else {
			const copy = cloneCell(cell);
			copy.removeAttribute('rowspan');
			added.append(copy);
		}
	}

	row[side === 'above' ? 'before' : 'after'](added);
};
