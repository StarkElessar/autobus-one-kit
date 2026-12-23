import { findAncestor } from './find-ancestor';

export interface TablePlace {
	table: HTMLTableElement;
	cell: HTMLTableCellElement;
}

/** Таблица и ячейка, в которой стоит курсор или начало выделения. */
export const findTableCell = (root: HTMLElement, range: Range): TablePlace | null => {
	if (!root.contains(range.commonAncestorContainer)) {
		return null;
	}

	const cell = findAncestor(root, range.startContainer, 'TD', 'TH') as HTMLTableCellElement | null;
	const table = cell?.closest('table');

	return cell && table && root.contains(table) ? { table, cell } : null;
};
