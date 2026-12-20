import type { ReactNode } from 'react';

import { defaultKitContext, type KitContextValue } from '#internal/kit-context';
import { roundNumber } from '#internal/number/number';

import { type GridColumn, isExcelCell } from '../table/column';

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

const sumNumbers = (values: readonly unknown[]) => {
	const sum = values.reduce<number>((total, value) => total + (typeof value === 'number' && Number.isFinite(value) ? value : 0), 0);

	// сложение дробей даёт хвост: 0.1 + 0.2 это 0.30000000000000004
	return roundNumber(sum, 10);
};

const toGridColumn = <T,>(
	column: AnyTypedColumn<T>,
	{ empty: commonEmpty, typeDefaults, sanitizeHtml }: DataColumnsOptions,
	kit: KitContextValue
): GridColumn<T> => {
	const { column: typeColumn, toText, render = toText, toGroup, toTotal, toExcel, isSummable } = getColumnType(column.type);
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
		newTab,
		excel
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

	const getExcelCell = (row: T) => {
		const value = getValue(row);
		const content = excel && excel.cell ? excel.cell(row) : isEmpty(value) ? null : toExcel(value, settings, context);
		const cell = isExcelCell(content) ? content : { value: content };

		return href && cell.href === undefined && !isEmpty(cell.value) ? { ...cell, href: href(row) } : content;
	};

	const getExcelTotal = (rows: readonly T[]) => {
		if (excel && excel.cell) {
			const { cell: getOwn } = excel;
			const own = rows.map((row) => getOwn(row))
				.map((content) => isExcelCell(content) ? content : { value: content })
				.filter(({ value }) => Number.isFinite(value));
			const [cell] = own;

			// итог должен сойтись с тем, что стоит в ячейках файла
			if (cell) {
				return { value: sumNumbers(own.map(({ value }) => value)), format: cell.format };
			}
		}

		return toExcel(sumNumbers(rows.map((row) => getValue(row))), settings, context);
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
			: total || undefined,
		excel: excel !== false && {
			...excel,
			cell: getExcelCell,
			total: excel?.total ?? (total && isSummable ? getExcelTotal : undefined)
		}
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
		? { width: 50, ...column, sortable: false, excel: false }
		: toGridColumn(column as AnyTypedColumn<T>, options, kit);
});
