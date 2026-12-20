import type { ReactNode } from 'react';

import { defaultKitContext, type KitContextValue } from '#internal/kit-context';

import type { GridColumn } from '../table/column';

import { CellLink, getColumnType, type TypeSettings } from './column-types';
import type { DataColumn, DataColumnsOptions, DataColumnType } from './data-column';

/** Колонка с типом без проверок TypeScript: в общем коде тип значения неизвестен. */
interface AnyTypedColumn<T> extends TypeSettings, Omit<GridColumn<T>, 'id' | 'title' | 'cell' | 'total'> {
	type: DataColumnType;
	id?: string | undefined;
	field?: string | undefined;
	value?: ((row: T) => unknown) | undefined;
	cell?: ((row: T) => ReactNode) | undefined;
	href?: ((row: T) => string | null | undefined) | undefined;
	color?: ((value: unknown, row: T) => string | null | undefined) | undefined;
	empty?: ReactNode;
	groupable?: boolean | undefined;
	total?: boolean | ((value: number) => ReactNode) | undefined;
}

const isEmpty = (value: unknown) => value === null || value === undefined || typeof value === 'string' && !value.trim();

/** `undefined` значит «не задано» и чужую настройку не стирает. */
const dropUndefined = <S extends object>(settings: S | undefined) =>
	Object.fromEntries(Object.entries(settings ?? {}).filter(([, value]) => value !== undefined)) as Partial<S>;

const toGridColumn = <T,>(
	column: AnyTypedColumn<T>,
	{ empty: commonEmpty, typeDefaults, sanitizeHtml }: DataColumnsOptions,
	kit: KitContextValue
): GridColumn<T> => {
	const { column: typeColumn, toText, render = toText, toGroup, toTotal } = getColumnType(column.type);
	const settings = {
		...typeColumn,
		...dropUndefined(typeDefaults?.[column.type]),
		...dropUndefined(column)
	} as AnyTypedColumn<T>;
	const {
		field = '',
		id = field,
		value: getValue = (row: T) => row[field as keyof T],
		empty = commonEmpty,
		groupable = true,
		href,
		color,
		total,
		newTab
	} = settings;
	const context = { kit, sanitizeHtml };

	const renderCell = (row: T) => {
		const value = getValue(row);

		if (isEmpty(value)) {
			return empty;
		}

		const content = render(value, settings, context);
		const address = href?.(row);

		return address ? <CellLink href={address} newTab={newTab}>{content}</CellLink> : content;
	};

	return {
		...settings,
		id,
		cell: settings.cell ?? renderCell,
		cellColor: color && ((row) => color(getValue(row), row)),
		groupValue: groupable
			? settings.groupValue ?? ((row) => {
				const value = getValue(row);

				return isEmpty(value) ? null : toGroup(value, settings, context);
			})
			: undefined,
		groupTitle: settings.groupTitle ?? settings.cell ?? ((row) => {
			const value = getValue(row);

			return isEmpty(value) ? empty : toText(value, settings, context);
		}),
		total: total === true
			? (value) => toTotal(value, settings, context)
			: total || undefined
	};
};

/** Настройки `KitProvider` функция не видит, поэтому для отрисовки есть `useDataColumns`. */
export const toGridColumns = <T,>(
	columns: ReadonlyArray<DataColumn<T>>,
	options: DataColumnsOptions = {},
	kit: KitContextValue = defaultKitContext
) => columns.map((column): GridColumn<T> => {
	if (column.type === undefined) {
		return column;
	}

	return column.type === 'actions'
		? { width: 50, ...column, sortable: false }
		: toGridColumn(column as AnyTypedColumn<T>, options, kit);
});
