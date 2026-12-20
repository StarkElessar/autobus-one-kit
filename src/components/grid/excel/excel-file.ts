import type { ExcelCell, ExcelValue } from '../table/column';

export type { ExcelCell, ExcelValue };

export const ExcelRowType = {
	Header: 'header',
	Group: 'group',
	Data: 'data',
	GroupTotal: 'group-total',
	Total: 'total'
} as const;

export type ExcelRowType = typeof ExcelRowType[keyof typeof ExcelRowType];

export interface ExcelRow {
	/** Нет у строк, которые добавила страница. */
	type?: ExcelRowType | undefined;
	/** Ячейки по именам колонок. */
	cells: Partial<Record<string, ExcelCell | ExcelValue>>;
	/** Заливка всей строки, цвет CSS. Цвет ячейки важнее. */
	color?: string | undefined;
	bold?: boolean | undefined;
}

export interface ExcelColumn {
	/** Имя колонки грида. */
	id: string;
	/** Ширина в пикселях. */
	width: number;
}

/** Файл до записи. Его можно менять как угодно: это обычный объект. */
export interface ExcelFile {
	/** Имя файла, `.xlsx` добавится само. */
	name: string;
	/** Название листа. */
	sheetName: string;
	columns: ExcelColumn[];
	rows: ExcelRow[];
	/** Сколько первых колонок закреплено. */
	pinnedColumns: number;
	/** Автофильтр на шапке. */
	filter: boolean;
}
