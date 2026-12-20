import type { ReactNode } from 'react';

import type { GridColumn } from './column';

/** Строка таблицы, в которой не данные: заголовок или итог группы. Рисует себя сама. */
export class GridLine<T> {
	/** Уникален вместе с ключами строк данных. */
	readonly key: string;
	/** Ячейки строки, вместе они занимают все колонки. */
	readonly render: (columns: ReadonlyArray<GridColumn<T>>) => ReactNode;

	constructor(key: string, render: (columns: ReadonlyArray<GridColumn<T>>) => ReactNode) {
		this.key = key;
		this.render = render;
	}
}

/** Строки данных и свои строки слоёв по порядку. */
export type GridLines<T> = ReadonlyArray<T | GridLine<T>>;
