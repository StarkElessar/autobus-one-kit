import type { ComponentPropsWithRef, MouseEvent, PointerEvent, ReactNode } from 'react';

import type { GridColumn, RowKey } from './column';
import type { GridLines } from './grid-line';
import type { ColumnWidths } from './layout';

/** Атрибуты строки данных, только простые значения: по ним таблица видит, что строку пора перерисовать. */
export interface RowAttributes {
	'className'?: string | undefined;
	'aria-busy'?: boolean | undefined;
	'aria-current'?: boolean | undefined;
	/** Новой строки у страницы ещё нет: её не отмечают, и меню строки на ней не открывается. */
	'data-new'?: boolean | undefined;
	[name: `data-${string}`]: string | number | boolean | undefined;
}

/** `column`: колонка, по ячейке которой попали. `lines`: всё, что в теле таблицы, вместе с заголовками групп. */
export type RowHandler<T, E> = (row: T, column: GridColumn<T>, event: E, lines: GridLines<T>) => void;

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
	getHeadProps?: ((column: GridColumn<T>) => ComponentPropsWithRef<'th'> & { 'data-draggable'?: boolean }) | undefined;
	/** Обёртка вокруг названия колонки. */
	renderTitle?: ((column: GridColumn<T>, title: ReactNode, rows: readonly T[]) => ReactNode) | undefined;
	/** Добавка в конец ячейки шапки. `columns`: все колонки на экране по порядку. */
	renderHeadEnd?: ((column: GridColumn<T>, columns: ReadonlyArray<GridColumn<T>>) => ReactNode) | undefined;
	/** Изменился: строки прокручиваются к началу. */
	scrollKey?: string | number | undefined;
	/** Прокрутить к строке по ключу: новый объект запроса запускает прокрутку. */
	scrollToRow?: { key: RowKey } | undefined;
	/** Ключ строки, которая остаётся в разметке, даже когда её прокрутили за край: в ней что-то открыто. */
	keepRow?: RowKey | undefined;
	/** Вызывается для каждой видимой строки данных при каждой отрисовке грида. Содержимому ячеек атрибуты даёт `RowContext`. */
	getRowAttributes?: ((row: T) => RowAttributes | undefined) | undefined;
	/** Ссылки, кнопки и поля внутри строки нажимаются сами по себе, для них не вызывается. */
	onRowClick?: RowHandler<T, MouseEvent<HTMLElement>> | undefined;
	/** Ссылки, кнопки и поля не считаются. */
	onRowDoubleClick?: RowHandler<T, MouseEvent<HTMLElement>> | undefined;
	/** Правая кнопка, в том числе на ссылке или поле. */
	onRowContextMenu?: RowHandler<T, MouseEvent<HTMLElement>> | undefined;
	/** Ссылки, кнопки и поля не считаются. */
	onRowPointerDown?: RowHandler<T, PointerEvent<HTMLElement>> | undefined;
	/** Итог по колонке. `undefined`: остаётся `footer` колонки. */
	renderFooter?: ((column: GridColumn<T>) => ReactNode) | undefined;
	/** Пункты меню колонки: `Menu.Item` и другие. Показывает их слой меню. `columns`: все колонки, вместе со скрытыми. */
	renderMenu?: ((column: GridColumn<T>, columns: ReadonlyArray<GridColumn<T>>) => ReactNode) | undefined;
	/** Меню колонки закрыли. При выборе пункта срабатывает раньше, чем его `onSelect`. */
	onMenuClose?: (() => void) | undefined;
	/** Полоса над таблицей, внутри рамки. `columns`: все колонки, вместе со скрытыми. `isLoading`: идёт загрузка. */
	renderTop?: ((columns: ReadonlyArray<GridColumn<T>>, rows: readonly T[], isLoading: boolean) => ReactNode) | undefined;
}
