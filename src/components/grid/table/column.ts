import type { ReactNode } from 'react';

export interface GridColumn<T> {
	/** Имя колонки: по нему её находят настройки, сортировка и выгрузка. */
	id: string;
	title?: ReactNode;
	/**
	 * Ширина в пикселях. Если колонки уже грида, они растягиваются пропорционально.
	 * @default 120
	 */
	width?: number | undefined;
	/** Имя общего заголовка для соседних колонок. Несколько уровней: массив, начиная с верхнего. */
	group?: string | readonly string[] | undefined;
	/** Стоит слева и не уезжает при прокрутке. */
	pinned?: boolean | undefined;
	hidden?: boolean | undefined;
	/** @default true */
	resizable?: boolean | undefined;
	/** @default true */
	sortable?: boolean | undefined;
	cell: (row: T) => ReactNode;
	/** Ячейка в строке итогов. Строка появляется, если итог есть хотя бы у одной колонки. */
	footer?: ReactNode;
}

export type RowKey = string | number;

export const getColumnWidth = <T>({ width = 120 }: GridColumn<T>) => width;
