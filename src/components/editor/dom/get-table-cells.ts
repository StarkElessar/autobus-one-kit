/** Ячейки самой таблицы, без тех, что во вложенных. */
export const getTableCells = (table: HTMLTableElement): HTMLTableCellElement[] => [...table.rows].flatMap((row) => [...row.cells]);
