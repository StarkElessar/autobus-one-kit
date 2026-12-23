import { getTableCols } from './get-table-cols';
import { readTableGrid } from './table-grid';

/** Ширина в процентах: из стиля, а в старой разметке из атрибута. */
const readShare = (element: HTMLElement): number => {
	const width = element.style.width || (element.getAttribute('width') ?? '');

	return width.endsWith('%') ? parseFloat(width) || 0 : 0;
};

/** Доли столбцов вместе больше 100%: сжимает все одинаково. Иначе браузер отнимет всё лишнее у последнего столбца. */
export const fitColumnWidths = (table: HTMLTableElement): void => {
	const { cells, columns } = readTableGrid(table);
	const cols = getTableCols(table, columns);
	const own = [...cols, ...new Set(cells.flat())].filter((element) => element !== undefined);
	let total = 0;

	for (let index = 0; index < columns; index += 1) {
		const column = [cols[index], ...cells.map((row) => row[index]).filter((cell) => cell?.colSpan === 1)];
		total += Math.max(0, ...column.map((element) => element ? readShare(element) : 0));
	}

	if (total <= 100) {
		return;
	}

	for (const element of own) {
		const share = readShare(element);

		if (share > 0) {
			const next = `${String(Number((share * 100 / total).toFixed(2)))}%`;

			if (element.style.width) {
				element.style.width = next;
			}
			else {
				element.setAttribute('width', next);
			}
		}
	}
};
