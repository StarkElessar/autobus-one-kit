import { expect, test } from 'vitest';

import { createTranslate } from '#messages/create-translate';

import { type GridColumn, toGridColumns } from '../index';

import { createExcelFile } from './create-excel-file';
import { type ExcelRow, ExcelRowType } from './excel-file';

interface Row {
	a: string;
	b: string;
	c: string;
	d: string;
}

const row: Row = { a: '1', b: '2', c: '3', d: '4' };

const dataRows = (rows: readonly ExcelRow[]) => rows.filter(({ type }) => type === ExcelRowType.Data);

test('GX-1: в файле видимые колонки в порядке экрана, закреплённые первыми, строки все', async () => {
	const columns = toGridColumns<Row>([
		{ type: 'text', field: 'a', title: 'A' },
		{ type: 'text', field: 'b', title: 'B' },
		{ type: 'text', field: 'c', title: 'C' },
		{ type: 'text', field: 'd', title: 'D' },
		{ type: 'actions', id: 'actions', title: 'Действия', cell: () => null }
	]);
	const file = await createExcelFile({
		name: 'report',
		columns,
		columnsState: { order: ['b', 'c', 'd', 'a', 'actions'], visible: { d: false }, pinned: { c: true } },
		rows: [row, { ...row, a: '5' }]
	});
	const data = dataRows(file.rows);

	expect(file.columns.map(({ id }) => id)).toEqual(['c', 'b', 'a']);
	expect(data).toHaveLength(2);
	expect(Object.keys(data[0]?.cells ?? {})).toEqual(['c', 'b', 'a']);
	expect(data[0]?.cells.a).toBe('1');
	expect(data[1]?.cells.a).toBe('5');
	expect(file.rows.some(({ cells }) => 'actions' in cells || 'd' in cells)).toBe(false);
});

test('GX-2: excel: false убирает колонку из файла', async () => {
	const columns = toGridColumns<Row>([
		{ type: 'text', field: 'a', title: 'A' },
		{ type: 'text', field: 'b', title: 'B', excel: false }
	]);
	const file = await createExcelFile({ name: 'report', columns, rows: [row] });

	expect(file.columns.map(({ id }) => id)).toEqual(['a']);
	expect(file.rows.every(({ cells }) => !('b' in cells))).toBe(true);
});

test('GX-5: html попадает в файл текстом с переносами, пустое значение остаётся пустым', async () => {
	const columns = toGridColumns<{ value: string | null }>([
		{ type: 'html', field: 'value', title: 'Разметка' }
	], { empty: '—' });
	const file = await createExcelFile({
		name: 'report',
		columns,
		rows: [
			{ value: '<b>Важно</b><br>Вторая строка' },
			{ value: '<p>Первый</p><p>Второй</p>' },
			{ value: null },
			{ value: '  ' }
		]
	});
	const data = dataRows(file.rows);

	expect(data[0]?.cells.value).toBe('Важно\nВторая строка');
	expect(data[1]?.cells.value).toBe('Первый\nВторой');
	expect(data[2]?.cells.value).toBeNull();
	expect(data[3]?.cells.value).toBeNull();
});

test('GX-7: цвет ячейки из колонки попадает в модель файла', async () => {
	const statusColors: Record<string, string> = { 'Новый': '#e0f2fe' };
	const columns = toGridColumns<{ status: string }>([
		{ type: 'text', field: 'status', title: 'Статус', color: (_value, current) => statusColors[current.status] ?? null }
	]);
	const file = await createExcelFile({
		name: 'report',
		columns,
		rows: [{ status: 'Новый' }, { status: 'Готов' }]
	});
	const data = dataRows(file.rows);

	expect(data[0]?.cells.status).toEqual({ color: '#e0f2fe', value: 'Новый' });
	expect(data[1]?.cells.status).toBe('Готов');
});

test('GX-8: заголовок JSX даёт id, excel.title его заменяет', async () => {
	const columns = toGridColumns<Row>([
		{ type: 'text', field: 'a', title: <b>Пользовательский</b> },
		{ type: 'text', field: 'b', title: <b>Второй</b>, excel: { title: 'Свой заголовок' } }
	]);
	const file = await createExcelFile({ name: 'report', columns, rows: [row] });
	const header = file.rows.find(({ type }) => type === ExcelRowType.Header);

	expect(header?.cells.a).toMatchObject({ value: 'a' });
	expect(header?.cells.b).toMatchObject({ value: 'Свой заголовок' });
});

test('GX-8: ширина берётся из columnsState, excel.width важнее', async () => {
	const columns = toGridColumns<Row>([
		{ type: 'text', field: 'a', title: 'A', width: 100 },
		{ type: 'text', field: 'b', title: 'B', width: 110, excel: { width: 300 } },
		{ type: 'text', field: 'c', title: 'C' }
	]);
	const file = await createExcelFile({
		name: 'report',
		columns,
		columnsState: { widths: { a: 240, b: 250 } },
		rows: [row]
	});

	expect(file.columns.map(({ id, width }) => [id, width])).toEqual([
		['a', 240],
		['b', 300],
		['c', 120]
	]);
});

test('GX-8: колонка без типа берёт из cell строку и число, JSX даёт пустую ячейку', async () => {
	interface Plain {
		text: string;
		count: number;
	}

	const plainColumns: Array<GridColumn<Plain>> = [
		{ id: 'text', title: 'Текст', cell: ({ text }) => text },
		{ id: 'count', title: 'Число', cell: ({ count }) => count },
		{ id: 'jsx', title: 'Разметка', cell: ({ text }) => <b>{text}</b> }
	];
	const file = await createExcelFile({ name: 'report', columns: plainColumns, rows: [{ text: 'Анна', count: 42 }] });
	const data = dataRows(file.rows)[0];

	expect(data?.cells.text).toBe('Анна');
	expect(data?.cells.count).toBe(42);
	expect(data?.cells.jsx).toBeNull();
});

test('GX-9: шапка в два уровня повторяет colSpan и rowSpan, закрепление и фильтр отмечены', async () => {
	interface HeadRow {
		id: number;
		amount: number;
		tax: number;
		client: string;
	}

	const columns = toGridColumns<HeadRow>([
		{ type: 'id', field: 'id', title: 'Id', pinned: true },
		{ type: 'number', field: 'amount', title: 'Сумма', group: 'Деньги' },
		{ type: 'number', field: 'tax', title: 'Налог', group: 'Деньги' },
		{ type: 'text', field: 'client', title: 'Клиент' }
	]);
	const file = await createExcelFile({
		name: 'report',
		columns,
		rows: [{ id: 1, amount: 10, tax: 1, client: 'Анна' }]
	});
	const headers = file.rows.filter(({ type }) => type === ExcelRowType.Header);

	expect(headers).toHaveLength(2);
	expect(headers[0]?.cells).toMatchObject({
		id: { value: 'Id', colSpan: 1, rowSpan: 2 },
		amount: { value: 'Деньги', colSpan: 2, rowSpan: 1 },
		client: { value: 'Клиент', colSpan: 1, rowSpan: 2 }
	});
	expect(headers[1]?.cells).toEqual({
		amount: { value: 'Сумма', align: 'center', wrap: true, colSpan: 1, rowSpan: 1 },
		tax: { value: 'Налог', align: 'center', wrap: true, colSpan: 1, rowSpan: 1 }
	});
	expect(file.pinnedColumns).toBe(1);
	expect(file.filter).toBe(true);
});

interface GroupRow {
	id: number;
	city: string;
	client: string;
	sum: number;
}

const groupRows: GroupRow[] = [
	{ id: 1, city: 'Минск', client: 'Анна', sum: 10 },
	{ id: 2, city: 'Минск', client: 'Борис', sum: 20 }
];

const groupColumns = toGridColumns<GroupRow>([
	{ type: 'id', field: 'id', title: 'Id' },
	{ type: 'text', field: 'city', title: 'Город' },
	{ type: 'text', field: 'client', title: 'Клиент' },
	{ type: 'number', field: 'sum', title: 'Сумма', decimals: 2, total: true }
]);

test('GX-10: вложенные группы дают заголовки с числом строк, отступ и итоги', async () => {
	const file = await createExcelFile({
		name: 'report',
		columns: groupColumns,
		groups: ['city', 'client'],
		rows: groupRows
	});
	const rows = file.rows;

	expect(rows.map(({ type }) => type)).toEqual([
		ExcelRowType.Header,
		ExcelRowType.Group,
		ExcelRowType.Group,
		ExcelRowType.Data,
		ExcelRowType.GroupTotal,
		ExcelRowType.Group,
		ExcelRowType.Data,
		ExcelRowType.GroupTotal,
		ExcelRowType.GroupTotal,
		ExcelRowType.Total
	]);
	expect(rows[1]?.cells.id).toEqual({ value: 'Минск всего: 2', indent: 0 });
	expect(rows[2]?.cells.id).toEqual({ value: 'Анна всего: 1', indent: 1 });
	expect(rows[3]?.cells.sum).toEqual({ value: 10, format: '#,##0.00' });
	expect(rows[4]?.cells.sum).toEqual({ value: 10, format: '#,##0.00' });
	expect(rows[5]?.cells.id).toEqual({ value: 'Борис всего: 1', indent: 1 });
	expect(rows[7]?.cells.sum).toEqual({ value: 20, format: '#,##0.00' });
	expect(rows[8]?.cells.sum).toEqual({ value: 30, format: '#,##0.00' });
	expect(rows[9]?.cells.sum).toEqual({ value: 30, format: '#,##0.00' });
});

test('GX-10: группа по скрытой колонке остаётся в файле, а колонка скрыта', async () => {
	const file = await createExcelFile({
		name: 'report',
		columns: groupColumns,
		columnsState: { visible: { city: false } },
		groups: ['city'],
		rows: groupRows
	});
	const data = dataRows(file.rows)[0];

	expect(file.columns.map(({ id }) => id)).toEqual(['id', 'client', 'sum']);
	expect(file.rows[1]?.type).toBe(ExcelRowType.Group);
	expect(file.rows[1]?.cells.id).toEqual({ value: 'Минск всего: 2', indent: 0 });
	expect(data?.cells.city).toBeUndefined();
	expect(data?.cells.client).toBe('Анна');
});

test('GX-10: английский перевод меняет название листа и число строк группы', async () => {
	const file = await createExcelFile({
		name: 'report',
		columns: groupColumns,
		groups: ['city'],
		rows: groupRows
	}, { translate: createTranslate('en') });

	expect(file.sheetName).toBe('Sheet');
	expect(file.rows[1]?.cells.id).toEqual({ value: 'Минск total: 2', indent: 0 });
});

test('GX-1: без строк в файле остаётся только шапка', async () => {
	const file = await createExcelFile({ name: 'report', columns: groupColumns, rows: [] });

	expect(file.rows).toHaveLength(1);
	expect(file.rows[0]?.type).toBe(ExcelRowType.Header);
});

test('GX-11: итоги считаются по строкам файла, excel.total убирает или заменяет расчёт', async () => {
	const columns = toGridColumns<{ sum: number | null; tax: number; count: number; note: string }>([
		{ type: 'number', field: 'sum', title: 'Сумма', decimals: 2, total: true },
		{ type: 'number', field: 'tax', title: 'Налог', total: true, excel: { total: false } },
		{ type: 'number', field: 'count', title: 'Строк', total: true, excel: { total: (own) => `Строк: ${String(own.length)}` } },
		{ type: 'text', field: 'note', title: 'Текст', total: true }
	]);
	const file = await createExcelFile({
		name: 'report',
		columns,
		rows: [
			{ sum: 1.25, tax: 1, count: 1, note: 'раз' },
			{ sum: 2.25, tax: 2, count: 2, note: 'два' },
			{ sum: null, tax: 3, count: 3, note: 'три' },
			{ sum: Number.NaN, tax: 4, count: 4, note: 'четыре' }
		]
	});
	const total = file.rows.find(({ type }) => type === ExcelRowType.Total);

	expect(total?.cells).toEqual({
		sum: { value: 3.5, format: '#,##0.00' },
		count: 'Строк: 4'
	});
});

test('GX-11: у text с total: true итоговой строки в файле нет', async () => {
	const columns = toGridColumns<{ note: string }>([
		{ type: 'text', field: 'note', title: 'Текст', total: true }
	]);
	const file = await createExcelFile({ name: 'report', columns, rows: [{ note: 'раз' }] });

	expect(file.rows.some(({ type }) => type === ExcelRowType.Total)).toBe(false);
});

test('GX-10: группа по дате со своей отрисовкой названа датой', async () => {
	const columns = toGridColumns<Row>([{ type: 'date', field: 'a', title: 'A', cell: () => <b>день</b> }]);
	const file = await createExcelFile({ name: 'report', columns, groups: ['a'], rows: [{ ...row, a: '2026-12-01' }] });

	expect(file.rows[1]?.cells.a).toEqual({ value: '01.12.2026 всего: 1', indent: 0 });
});
