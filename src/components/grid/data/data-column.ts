import type { ReactNode } from 'react';

import type { DateUnit } from '#internal/date/date';

import type { GridColumn, GroupValue } from '../table/column';

/** Какие значения показывает каждый тип колонки. */
interface ColumnValues {
	text: string | number;
	/** Переносы строк остаются. */
	multiline: string;
	id: string | number;
	number: number;
	/** Длительность в минутах: `25:30`. */
	minutes: number;
	/** Длительность в секундах: `01:02:03`. */
	seconds: number;
	/** Строка: дата ISO. */
	date: Date | string;
	dateTime: Date | string;
	yesNo: boolean;
	/** Значение само адрес. Чтобы сделать ссылкой другой тип, есть `href`. */
	link: string;
	/** Без `sanitizeHtml` виден только текст. */
	html: string;
	/** Адрес картинки. */
	image: string;
}

export type DataColumnType = keyof ColumnValues;

/** Настройки, которые есть только у этого типа. */
interface ColumnSettings extends Record<DataColumnType, object> {
	number: {
		/** Округляет и дополняет нулями. По умолчанию число видно целиком. */
		decimals?: number | undefined;
		/** Сразу за числом: `'%'`, `' ₽'`. */
		suffix?: string | undefined;
	};
	date: {
		/** @default 'day' */
		unit?: DateUnit | undefined;
	};
	link: {
		/** Что видно вместо адреса. */
		text?: ReactNode;
		href?: undefined;
	};
}

type Simple<T> = { [K in keyof T]: T[K] };

/** Настройки, которым строка не нужна: их можно задать сразу для всех колонок этого типа. */
export type ColumnTypeDefaults = {
	[K in DataColumnType]?: Simple<ColumnSettings[K] & SharedSettings<ColumnValues[K], unknown>> | undefined;
};

interface SharedSettings<V, T> {
	width?: number | undefined;
	cellClassName?: string | undefined;
	/** Вид пустого значения. */
	empty?: ReactNode;
	/** Заливка ячейки, непрозрачный цвет CSS. */
	color?: ((value: V | null | undefined, row: T) => string | null | undefined) | undefined;
	/**
	 * Открывать ссылку в новой вкладке.
	 * @default true
	 */
	newTab?: boolean | undefined;
	/**
	 * Можно группировать по этой колонке.
	 * @default `false` у `id`, `link`, `html` и `image`, у остальных `true`
	 */
	groupable?: boolean | undefined;
}

/** Поля строки, в которых лежит значение этого типа. */
type FieldOf<T, V> = { [K in keyof T]-?: T[K] extends V | null | undefined ? K : never }[keyof T] & string;

/** Откуда берётся значение: из поля или из функции. */
type ValueSource<T, V> =
	| {
		field: FieldOf<T, V>;
		value?: undefined;
		/** @default `field` */
		id?: string | undefined;
	}
	| {
		field?: undefined;
		value: (row: T) => V | null | undefined;
		id: string;
	};

interface RowSettings<T> extends Omit<GridColumn<T>, 'id' | 'cell' | 'cellColor' | 'total' | 'groupValue'> {
	/** Адрес: значение становится ссылкой. */
	href?: ((row: T) => string | null | undefined) | undefined;
	/** Заменяет вид ячейки. */
	cell?: ((row: T) => ReactNode) | undefined;
	groupValue?: ((row: T) => GroupValue) | undefined;
	/** `true`: итог в том же виде, что значения. */
	total?: boolean | ((value: number) => ReactNode) | undefined;
}

type TypedColumn<T, K extends DataColumnType> =
	& { type: K }
	& RowSettings<T>
	& SharedSettings<ColumnValues[K], T>
	& ColumnSettings[K]
	& ValueSource<T, ColumnValues[K]>;

/** Кнопки: по такой колонке не сортируют и не группируют. */
interface ActionsColumn<T> extends Omit<GridColumn<T>, 'sortable' | 'groupValue' | 'groupTitle' | 'total' | 'excel'> {
	type: 'actions';
}

/** Колонка `DataGrid`: тип и поле или обычная `GridColumn` без `type`. */
export type DataColumn<T> =
	| { [K in DataColumnType]: TypedColumn<T, K> }[DataColumnType]
	| ActionsColumn<T>
	| GridColumn<T> & { type?: undefined };

export interface DataColumnsOptions {
	/** Вид пустого значения во всех колонках. */
	empty?: ReactNode;
	/** Настройки типов, одни на весь продукт. Настройка самой колонки важнее. */
	typeDefaults?: ColumnTypeDefaults | undefined;
	/** Чистит разметку для колонок `html`. Без неё виден только текст. */
	sanitizeHtml?: ((html: string) => string) | undefined;
}
