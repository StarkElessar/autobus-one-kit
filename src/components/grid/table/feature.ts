import type { ReactNode, ThHTMLAttributes } from 'react';

import type { GridColumn } from './column';
import type { GridLines } from './grid-line';
import type { ColumnWidths } from './layout';

/** Возможность, которую слой добавляет к таблице. Сама таблица о слоях над ней не знает. */
export interface GridFeature<T> {
	/** Порядок, набор и закрепление колонок. Функция должна быть одной и той же, пока не изменился её результат. */
	columns?: ((columns: ReadonlyArray<GridColumn<T>>) => ReadonlyArray<GridColumn<T>>) | undefined;
	/**
	 * Свои строки среди строк данных: заголовки и итоги групп. `columns`: все колонки, вместе со скрытыми.
	 * Функция должна быть одной и той же, пока не изменился её результат.
	 */
	lines?: ((lines: GridLines<T>, columns: ReadonlyArray<GridColumn<T>>) => GridLines<T>) | undefined;
	/** Ширины, которые заменяют заданные в колонках. */
	widths?: ColumnWidths | undefined;
	/** Атрибуты ячейки шапки. */
	getHeadProps?: ((column: GridColumn<T>) => ThHTMLAttributes<HTMLTableCellElement>) | undefined;
	/** Обёртка вокруг названия колонки. */
	renderTitle?: ((column: GridColumn<T>, title: ReactNode) => ReactNode) | undefined;
	/** Добавка в конец ячейки шапки. `columns`: все колонки на экране по порядку. */
	renderHeadEnd?: ((column: GridColumn<T>, columns: ReadonlyArray<GridColumn<T>>) => ReactNode) | undefined;
	/** Итог по колонке. `undefined`: остаётся `footer` колонки. */
	renderFooter?: ((column: GridColumn<T>) => ReactNode) | undefined;
	/** Пункты меню колонки: `Menu.Item` и другие. Показывает их слой меню. `columns`: все колонки, вместе со скрытыми. */
	renderMenu?: ((column: GridColumn<T>, columns: ReadonlyArray<GridColumn<T>>) => ReactNode) | undefined;
	/** Меню колонки закрыли. При выборе пункта срабатывает раньше, чем его `onSelect`. */
	onMenuClose?: (() => void) | undefined;
	/** Полоса над таблицей, внутри рамки. `columns`: все колонки, вместе со скрытыми. */
	renderTop?: ((columns: ReadonlyArray<GridColumn<T>>, rows: readonly T[]) => ReactNode) | undefined;
}
