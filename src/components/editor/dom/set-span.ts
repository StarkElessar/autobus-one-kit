/** Сколько строк или столбцов занимает ячейка. Одну не пишем. */
export const setSpan = (cell: HTMLTableCellElement, side: 'rowspan' | 'colspan', value: number): void => {
	if (value > 1) {
		cell.setAttribute(side, String(value));
	}
	else {
		cell.removeAttribute(side);
	}
};
