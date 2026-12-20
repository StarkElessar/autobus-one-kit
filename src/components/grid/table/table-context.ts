import { createContext, type RefObject } from 'react';

import type { GridColumn } from './column';
import type { GridLines } from './grid-line';

export interface TableContent<T> {
	lines: GridLines<T>;
	/** Видимые колонки по порядку. */
	columns: ReadonlyArray<GridColumn<T>>;
}

/** Всё, что есть в таблице, вместе с неотрисованным. Сам объект один и тот же, поэтому ячейки из-за него не перерисовываются. */
export const TableContext = createContext<RefObject<TableContent<unknown>>>({ current: { lines: [], columns: [] } });
