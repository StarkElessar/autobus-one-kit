export interface TableGrid {
	rows: HTMLTableRowElement[];
	/** Какая ячейка закрывает это место: объединённая стоит сразу в нескольких. */
	cells: (HTMLTableCellElement | undefined)[][];
	columns: number;
}

/** Ячейки таблицы по местам, с учётом объединённых. */
export const readTableGrid = (table: HTMLTableElement): TableGrid => {
	const rows = [...table.rows];
	const cells: TableGrid['cells'] = rows.map(() => []);

	rows.forEach((row, rowIndex) => {
		// объединение не выходит за свою часть таблицы
		const last = rows.filter(({ parentNode }) => parentNode === row.parentNode).pop() ?? row;
		const sectionEnd = rows.indexOf(last) + 1;
		let column = 0;

		for (const cell of row.cells) {
			while (cells[rowIndex]?.[column]) {
				column += 1;
			}

			const bottom = cell.rowSpan === 0 ? sectionEnd : Math.min(sectionEnd, rowIndex + cell.rowSpan);

			for (let y = rowIndex; y < bottom; y += 1) {
				for (let x = column; x < column + cell.colSpan; x += 1) {
					(cells[y] ??= [])[x] ??= cell;
				}
			}

			column += cell.colSpan;
		}
	});

	return { rows, cells, columns: Math.max(0, ...cells.map(({ length }) => length)) };
};
