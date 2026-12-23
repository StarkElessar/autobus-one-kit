import { findTableCell } from './find-table-cell';
import { getTableCells } from './get-table-cells';
import { hasContent } from './has-content';
import { intersectRange } from './intersect-range';

/** Ячейки таблицы, в которых что-то выделено. Без выделения та, в которой стоит курсор. */
export const getSelectedCells = (root: HTMLElement, range: Range): HTMLTableCellElement[] => {
	const place = findTableCell(root, range);

	if (!place) {
		return [];
	}

	return getTableCells(place.table).filter((cell) => {
		const part = cell === place.cell || range.collapsed ? null : intersectRange(range, cell);

		if (!part) {
			return cell === place.cell;
		}

		// тройной клик заканчивает выделение в начале следующей ячейки: она не выделена. Пустая посередине выделена
		return !cell.contains(range.endContainer) || [...part.cloneContents().childNodes].some(hasContent);
	});
};
