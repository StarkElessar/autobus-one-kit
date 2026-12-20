import type { ReactNode, ThHTMLAttributes } from 'react';

import type { GridColumn } from './column';
import type { ColumnWidths } from './layout';

/** Возможность, которую слой добавляет к таблице. Сама таблица о слоях над ней не знает. */
export interface GridFeature<T> {
	/** Порядок, набор и закрепление колонок. Функция должна быть одной и той же, пока не изменился её результат. */
	columns?: ((columns: ReadonlyArray<GridColumn<T>>) => ReadonlyArray<GridColumn<T>>) | undefined;
	/** Ширины, которые заменяют заданные в колонках. */
	widths?: ColumnWidths | undefined;
	/** Атрибуты ячейки шапки. */
	getHeadProps?: ((column: GridColumn<T>) => ThHTMLAttributes<HTMLTableCellElement>) | undefined;
	/** Обёртка вокруг названия колонки. */
	renderTitle?: ((column: GridColumn<T>, title: ReactNode) => ReactNode) | undefined;
	/** Добавка в конец ячейки шапки. `columns`: все колонки на экране по порядку. */
	renderHeadEnd?: ((column: GridColumn<T>, columns: ReadonlyArray<GridColumn<T>>) => ReactNode) | undefined;
}
