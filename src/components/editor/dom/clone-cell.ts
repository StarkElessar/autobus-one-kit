import { createFiller } from './create-filler';

/** Пустая ячейка того же вида. */
export const cloneCell = (cell: HTMLTableCellElement): HTMLTableCellElement => {
	const copy = cell.cloneNode(false) as HTMLTableCellElement;
	copy.removeAttribute('id');
	copy.append(createFiller());

	return copy;
};
