import type { ReactNode } from 'react';

import type { GridColumn } from './column';

export interface HeadCell<T> {
	key: string;
	title: ReactNode;
	colSpan: number;
	rowSpan: number;
	/** Номер первой колонки под ячейкой. */
	index: number;
	/** Нет у заголовка группы. */
	column?: GridColumn<T>;
}

const getPath = <T>({ group = [] }: GridColumn<T>) => typeof group === 'string' ? [group] : group;

/** Шапка по уровням: соседние колонки одной группы стоят под общей ячейкой. */
export function getHeadRows<T>(columns: ReadonlyArray<GridColumn<T>>) {
	const depth = Math.max(0, ...columns.map((column) => getPath(column).length)) + 1;
	const rows = Array.from({ length: depth }, (): Array<HeadCell<T>> => []);

	for (const [index, column] of columns.entries()) {
		const path = getPath(column);
		const previous = columns[index - 1];
		/** Под закреплёнными и обычными ячейка одна быть не может: они прокручиваются по-разному. */
		const previousPath = previous && Boolean(previous.pinned) === Boolean(column.pinned) ? getPath(previous) : [];
		let isSame = true;

		for (const [level, title] of path.entries()) {
			const last = rows[level]?.[rows[level].length - 1];

			isSame &&= previousPath[level] === title;

			if (isSame && last) {
				last.colSpan++;
			}
			else {
				rows[level]?.push({ key: `${column.id} ${String(level)}`, title, colSpan: 1, rowSpan: 1, index });
			}
		}

		rows[path.length]?.push({
			key: column.id,
			title: column.title,
			colSpan: 1,
			rowSpan: depth - path.length,
			index,
			column
		});
	}

	return rows;
}
