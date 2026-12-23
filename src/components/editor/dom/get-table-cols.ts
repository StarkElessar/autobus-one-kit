/** Описания столбцов `<col>`, если их ровно по одному на столбец. Иначе править их нельзя, и список пуст. */
export const getTableCols = (table: HTMLTableElement, columns: number): HTMLTableColElement[] => {
	const cols = [...table.querySelectorAll<HTMLTableColElement>(':scope > colgroup > col, :scope > col')];

	return cols.length === columns && cols.every(({ span }) => span === 1) ? cols : [];
};
