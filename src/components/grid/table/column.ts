import type { ReactNode } from 'react';

/** Значение, по которому строки собираются в группу. */
export type GroupValue = string | number | boolean | null | undefined;

/** Что получает контрол, который правит ячейку. */
export interface GridCellEditor<T> {
	/** Строка вместе с несохранёнными изменениями. */
	row: T;
	/** Меняет поля строки. Сохранит их грид, когда ячейку закроют. */
	change: (patch: Partial<T>) => void;
	/** Сохранить не вышло. */
	invalid: boolean;
}

export interface GridColumn<T> {
	/** Имя колонки: по нему её находят настройки, сортировка и выгрузка. */
	id: string;
	title?: ReactNode;
	/**
	 * Ширина в пикселях. Если колонки уже грида, они растягиваются пропорционально.
	 * @default 120
	 */
	width?: number | undefined;
	/**
	 * Растягивать ли колонку, когда места больше, чем нужно.
	 * @default true
	 */
	stretch?: boolean | undefined;
	/** Имя общего заголовка для соседних колонок. Несколько уровней: массив, начиная с верхнего. */
	group?: string | readonly string[] | undefined;
	/** Стоит слева и не уезжает при прокрутке. */
	pinned?: boolean | undefined;
	/**
	 * `false`: если эта закреплённая колонка последняя, границу после неё не выделять.
	 * @default true
	 */
	pinEdge?: boolean | undefined;
	hidden?: boolean | undefined;
	/** @default true */
	resizable?: boolean | undefined;
	/** @default true */
	sortable?: boolean | undefined;
	/**
	 * `false`: у колонки нет меню, и в списке столбцов её тоже нет.
	 * @default true
	 */
	menu?: boolean | undefined;
	cell: (row: T) => ReactNode;
	cellClassName?: string | undefined;
	/** Заливка ячейки, непрозрачный цвет CSS. Текст на тёмном станет белым, на светлом чёрным. */
	cellColor?: ((row: T) => string | null | undefined) | undefined;
	/** Контрол для правки в ячейке. Работает вместе с `useGridCellEditing`. */
	edit?: ((editor: GridCellEditor<T>) => ReactNode) | undefined;
	/** По колонке можно группировать, и вот по какому значению. Даты и объекты превратите в строку. */
	groupValue?: ((row: T) => GroupValue) | undefined;
	/**
	 * Значение в заголовке группы. Получает первую строку группы.
	 * @default `cell`
	 */
	groupTitle?: ((row: T) => ReactNode) | undefined;
	/** По колонке считают итог, и вот как он выглядит. Значения дают `useGridTotals` и `useGridGrouping`. */
	total?: ((value: number) => ReactNode) | undefined;
	/** Ячейка в строке итогов. Строка появляется, если итог есть хотя бы у одной колонки. */
	footer?: ReactNode;
}

export type RowKey = string | number;

export const getColumnWidth = <T>({ width = 120 }: GridColumn<T>) => width;
