import type { ReactNode } from 'react';

import { formatDate } from '#internal/date/date-text';
import { defaultKitContext, type KitContextValue } from '#internal/kit-context';

import { arrangeColumns, type GridColumnsState } from '../columns/columns-state';
import { createGroups, getGroupColumns, type GridGroup } from '../groups/group';
import { getColumnWidth, type GridColumn, isExcelCell } from '../table/column';
import { getHeadRows } from '../table/head-rows';

import { type ExcelFile, type ExcelRow, ExcelRowType } from './excel-file';
import { createPause } from './pause';

const headColor = '#e5e7eb';
const groupColor = '#f3f4f6';

/** Текст, который React показал бы как есть. Разметку в файл не перенести. */
const getPlainText = (node: ReactNode) => typeof node === 'string' || typeof node === 'number' ? node : null;

const getExcel = <T>({ excel }: GridColumn<T>) => excel || {};

/** Видимые колонки в том же порядке, что на экране, с шириной из настроек. */
const getFileColumns = <T>(columns: ReadonlyArray<GridColumn<T>>, state: GridColumnsState) => {
	const shown = arrangeColumns(columns, state).filter(({ hidden, excel }) => !hidden && excel !== false);

	return [...shown.filter(({ pinned }) => pinned), ...shown.filter(({ pinned }) => !pinned)]
		.map((column) => ({ ...column, width: getExcel(column).width ?? state.widths?.[column.id] ?? getColumnWidth(column) }));
};

const getCell = <T>(column: GridColumn<T>, row: T) => {
	const { cell } = getExcel(column);

	return cell ? cell(row) : getPlainText(column.cell(row));
};

const getDataCell = <T>(column: GridColumn<T>, row: T) => {
	const content = getCell(column, row);
	const color = column.cellColor?.(row);

	return color ? { color, ...isExcelCell(content) ? content : { value: content } } : content;
};

const createHead = <T>(columns: ReadonlyArray<GridColumn<T>>) => getHeadRows(columns).map((cells): ExcelRow => ({
	type: ExcelRowType.Header,
	color: headColor,
	bold: true,
	cells: Object.fromEntries(cells.map(({ title, index, column, colSpan, rowSpan }) => [columns[index]?.id ?? '', {
		value: column ? getExcel(column).title ?? getPlainText(title) ?? column.id : getPlainText(title),
		align: 'center',
		wrap: true,
		colSpan,
		rowSpan
	}]))
}));

/** Значение группы текстом, как в заголовке на экране. */
const getGroupText = <T>({ column, rows: [row] }: GridGroup<T>) => {
	if (row === undefined) {
		return '';
	}

	const title = getPlainText((column.groupTitle ?? column.cell)(row));

	if (title !== null) {
		return String(title);
	}

	const content = getCell(column, row);
	const value = isExcelCell(content) ? content.value : content;

	return value instanceof Date ? formatDate(value) : String(value ?? '');
};

interface ExcelFileOptions<T> {
	/** Имя файла, `.xlsx` добавится само. */
	name: string;
	/** Колонки с типами сначала пропустите через `toGridColumns`. */
	columns: ReadonlyArray<GridColumn<T>>;
	columnsState?: GridColumnsState | undefined;
	/** Имена колонок, по которым собраны группы. */
	groups?: readonly string[] | undefined;
	rows: readonly T[];
}

/** Модель файла из колонок и строк грида. */
export const createExcelFile = async <T>(
	{ name, columns: givenColumns, columnsState = {}, groups = [], rows }: ExcelFileOptions<T>,
	{ translate }: Pick<KitContextValue, 'translate'> = defaultKitContext
): Promise<ExcelFile> => {
	const columns = getFileColumns(givenColumns, columnsState);
	const [first] = columns;
	const fileRows = createHead(columns);
	const pause = createPause();

	const addTotals = (type: ExcelRowType, own: readonly T[]) => {
		const cells = columns.flatMap((column) => {
			const { total } = getExcel(column);

			return total ? [[column.id, total(own)] as const] : [];
		});

		if (cells.length) {
			fileRows.push({ type, color: groupColor, bold: true, cells: Object.fromEntries(cells) });
		}
	};

	const addRows = async (own: readonly T[]) => {
		for (const row of own) {
			fileRows.push({
				type: ExcelRowType.Data,
				cells: Object.fromEntries(columns.map((column) => [column.id, getDataCell(column, row)]))
			});
			await pause();
		}
	};

	const addGroups = async (own: ReadonlyArray<GridGroup<T>>) => {
		for (const group of own) {
			const value = `${getGroupText(group)} ${translate('groupSize', { count: group.rows.length })}`.trim();

			fileRows.push({
				type: ExcelRowType.Group,
				color: groupColor,
				bold: true,
				cells: first ? { [first.id]: { value, indent: group.level } } : {}
			});

			await (group.groups.length ? addGroups(group.groups) : addRows(group.rows));
			addTotals(ExcelRowType.GroupTotal, group.rows);
		}
	};

	const groupColumns = getGroupColumns(groups, givenColumns);

	await (groupColumns.length ? addGroups(createGroups(rows, groupColumns)) : addRows(rows));

	if (rows.length) {
		addTotals(ExcelRowType.Total, rows);
	}

	return {
		name,
		sheetName: translate('sheet'),
		columns: columns.map(({ id, width }) => ({ id, width })),
		rows: fileRows,
		pinnedColumns: columns.filter(({ pinned }) => pinned).length,
		filter: true
	};
};
