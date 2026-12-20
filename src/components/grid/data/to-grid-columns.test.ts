import { expect, test, vi } from 'vitest';

import { DateUnit } from '#internal/date/date';

import {
	checkGridQuery,
	type ExcelCell,
	type ExcelValue,
	type GridColumn,
	type GridQuery,
	SortDirection,
	toGridColumns
} from '../index';

const first = <T>(columns: ReadonlyArray<GridColumn<T>>): GridColumn<T> => {
	const [column] = columns;

	if (!column) {
		throw new Error('Нет колонки');
	}

	return column;
};

interface NumberSettings {
	decimals?: number | undefined;
	suffix?: string | undefined;
}

const numberCell = (value: number, settings: NumberSettings = {}) => first(toGridColumns<{ value: number }>([
	{ type: 'number', field: 'value', title: 'Число', ...settings }
])).cell({ value });

const dateCell = (value: Date | string, unit?: DateUnit) => first(toGridColumns<{ value: Date | string }>([
	{ type: 'date', field: 'value', title: 'Дата', unit }
])).cell({ value });

const dateTimeCell = (value: Date | string) => first(toGridColumns<{ value: Date | string }>([
	{ type: 'dateTime', field: 'value', title: 'Дата и время' }
])).cell({ value });

const getExcelColumn = <T>(column: GridColumn<T>) => {
	const { excel } = column;

	if (!excel) {
		throw new Error('Нет настроек Excel');
	}

	return excel;
};

const getExcelTotal = <T>(column: GridColumn<T>) => {
	const { total } = getExcelColumn(column);

	if (typeof total !== 'function') {
		throw new Error('Нет итога Excel');
	}

	return total;
};

test('GD-1: число без decimals показывает все знаки, отрицательные тоже', () => {
	expect(numberCell(1234.5)).toBe('1\u00a0234,5');
	expect(numberCell(-1234.5)).toBe('-1\u00a0234,5');
});

test('GD-1: decimals округляет половину вверх и дополняет нулями', () => {
	expect(numberCell(1.005, { decimals: 2 })).toBe('1,01');
	expect(numberCell(-1.005, { decimals: 2 })).toBe('-1,01');
	expect(numberCell(1234, { decimals: 2 })).toBe('1\u00a0234,00');
});

test('GD-1: suffix стоит сразу за числом', () => {
	expect(numberCell(12.5, { suffix: '%' })).toBe('12,5%');
	expect(numberCell(1234, { decimals: 2, suffix: ' ₽' })).toBe('1\u00a0234,00 ₽');
});

test('GD-1: minutes и seconds показываются длительностью', () => {
	const minutes = first(toGridColumns<{ value: number }>([
		{ type: 'minutes', field: 'value', title: 'Минуты' }
	]));

	expect(minutes.cell({ value: 1530 })).toBe('25:30');
	expect(minutes.cell({ value: -90 })).toBe('-01:30');

	const seconds = first(toGridColumns<{ value: number }>([
		{ type: 'seconds', field: 'value', title: 'Секунды' }
	]));

	expect(seconds.cell({ value: 3723 })).toBe('01:02:03');
	expect(seconds.cell({ value: -5 })).toBe('-00:00:05');
	expect(seconds.cell({ value: 59.6 })).toBe('00:01:00');
	expect(seconds.cell({ value: -0.1 })).toBe('00:00:00');
});

test('GD-2: date и dateTime принимают Date и строку ISO', () => {
	expect(dateCell(new Date(2026, 11, 19))).toBe('19.12.2026');
	expect(dateCell('2026-12-19')).toBe('19.12.2026');
	expect(dateTimeCell(new Date(2026, 11, 19, 9, 30))).toBe('19.12.2026 09:30');
	expect(dateTimeCell('2026-12-19T09:30:00')).toBe('19.12.2026 09:30');
});

test('GD-2: строка без времени остаётся тем же днём при часах, отстающих от Гринвича', () => {
	const previous = process.env.TZ;

	try {
		process.env.TZ = 'America/New_York';
		// проверяем, что Node применил часовой пояс
		expect(new Date('2026-12-19T00:00:00Z').getTimezoneOffset()).toBe(300);
		expect(dateCell('2026-12-19')).toBe('19.12.2026');
		expect(dateCell('2026-12', DateUnit.Month)).toBe('Декабрь 2026');
		expect(dateCell('2026', DateUnit.Year)).toBe('2026');
		expect(dateCell(new Date(2026, 11, 19))).toBe('19.12.2026');
	}
	finally {
		if (previous === undefined) {
			delete process.env.TZ;
		}
		else {
			process.env.TZ = previous;
		}
	}
});

test('GD-2: непонятная строка видна как есть', () => {
	expect(dateCell('когда-нибудь')).toBe('когда-нибудь');
	expect(dateTimeCell('когда-нибудь')).toBe('когда-нибудь');
});

test('GD-2: дата месяцем показывает название месяца', () => {
	expect(dateCell('2026-12-19', DateUnit.Month)).toBe('Декабрь 2026');
	expect(dateCell(new Date(2026, 11, 19), DateUnit.Month)).toBe('Декабрь 2026');
});

test('GD-4: null, undefined, пустая строка и пробелы дают empty', () => {
	const column = first(toGridColumns<{ value: string | null | undefined }>([
		{ type: 'text', field: 'value', title: 'Текст' }
	], { empty: '—' }));

	expect(column.cell({ value: null })).toBe('—');
	expect(column.cell({ value: undefined })).toBe('—');
	expect(column.cell({ value: '' })).toBe('—');
	expect(column.cell({ value: '  ' })).toBe('—');
});

test('GD-4: ноль и false не пустые', () => {
	const number = first(toGridColumns<{ value: number | null }>([
		{ type: 'number', field: 'value', title: 'Число' }
	], { empty: '—' }));
	const yesNo = first(toGridColumns<{ value: boolean | null }>([
		{ type: 'yesNo', field: 'value', title: 'Да/Нет' }
	], { empty: '—' }));

	expect(number.cell({ value: 0 })).toBe('0');
	expect(yesNo.cell({ value: false })).toBe('Нет');
});

test('GD-4: свой empty колонки важнее общего, без empty ячейка пустая', () => {
	const columns = toGridColumns<{ value: string | null }>([
		{ type: 'text', field: 'value', title: 'Общее' },
		{ type: 'text', field: 'value', id: 'own', title: 'Своё', empty: 'Своё' }
	], { empty: 'Общее' });

	expect(first(columns).cell({ value: null })).toBe('Общее');
	expect(columns[1]?.cell({ value: null })).toBe('Своё');

	const withoutEmpty = first(toGridColumns<{ value: string | null }>([
		{ type: 'text', field: 'value', title: 'Пусто' }
	]));

	expect(withoutEmpty.cell({ value: null })).toBeUndefined();
});

test('GD-10: id шириной 65, без разделителей тысяч и без группировки', () => {
	const column = first(toGridColumns<{ value: number }>([
		{ type: 'id', field: 'value', title: 'Id' }
	]));

	expect(column.width).toBe(65);
	expect(column.cell({ value: 1234567 })).toBe('1234567');
	expect(column.groupValue).toBeUndefined();
});

test('GD-11: заголовок группы показывает число в том же виде, пустое как ячейка', () => {
	const number = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Сумма', decimals: 2, suffix: '%' }
	], { empty: '—' }));

	expect(number.groupTitle?.({ value: 1234.5 })).toBe('1\u00a0234,50%');

	const text = first(toGridColumns<{ value: string | null }>([
		{ type: 'text', field: 'value', title: 'Текст' }
	], { empty: '—' }));

	expect(text.groupValue?.({ value: null })).toBeNull();
	expect(text.groupValue?.({ value: '' })).toBeNull();
	expect(text.groupValue?.({ value: '  ' })).toBeNull();
	expect(text.groupTitle?.({ value: null })).toBe('—');
});

test('GD-11: заголовок группы со ссылкой выводит значение текстом, без ссылки', () => {
	const linked = first(toGridColumns<{ value: string }>([
		{ type: 'link', field: 'value', title: 'Ссылка', groupable: true }
	]));

	expect(linked.groupValue?.({ value: 'example.com' })).toBe('example.com');
	expect(linked.groupTitle?.({ value: 'example.com' })).toBe('example.com');

	const labelled = first(toGridColumns<{ value: string }>([
		{ type: 'link', field: 'value', title: 'Ссылка', text: 'Открыть', groupable: true }
	]));

	expect(labelled.groupTitle?.({ value: 'example.com' })).toBe('example.com');

	const href = first(toGridColumns<{ amount: number; id: number }>([
		{
			type: 'number',
			field: 'amount',
			title: 'Сумма',
			decimals: 2,
			href: ({ id }) => `/orders/${String(id)}`
		}
	]));

	expect(href.groupTitle?.({ id: 1, amount: 1234.5 })).toBe('1\u00a0234,50');
});

test('GD-11: даты, которые выглядят одинаково, попадают в одну группу', () => {
	const date = first(toGridColumns<{ value: Date | string }>([
		{ type: 'date', field: 'value', title: 'Дата' }
	]));
	const group = (value: Date | string) => date.groupValue?.({ value });

	expect(group('2026-12-19T09:30:00')).toBe(group('2026-12-19T18:45:00'));
	expect(group(new Date(2026, 11, 19))).toBe(group('2026-12-19'));
});

test('GD-11: groupable false запрещает группировку, явное groupable true у id разрешает', () => {
	const forbidden = first(toGridColumns<{ value: string }>([
		{ type: 'text', field: 'value', title: 'Текст', groupable: false }
	]));
	const allowed = first(toGridColumns<{ value: number }>([
		{ type: 'id', field: 'value', title: 'Id', groupable: true }
	]));

	expect(forbidden.groupValue).toBeUndefined();
	expect(allowed.groupValue?.({ value: 7 })).toBe(7);

	const query: GridQuery = {
		page: 1,
		pageSize: 20,
		groups: [{ columnId: 'value', direction: SortDirection.Asc }]
	};

	expect(checkGridQuery({ groups: query.groups }, query, [forbidden]).groups).toEqual([]);
	expect(checkGridQuery({ groups: query.groups }, query, [allowed]).groups).toEqual(query.groups);
});

test('GD-12: total: true повторяет формат значений колонки', () => {
	const number = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Сумма', decimals: 2, suffix: ' ₽', total: true }
	]));
	const minutes = first(toGridColumns<{ value: number }>([
		{ type: 'minutes', field: 'value', title: 'Минуты', total: true }
	]));
	const text = first(toGridColumns<{ value: number }>([
		{ type: 'text', field: 'value', title: 'Текст', total: true }
	]));

	expect(number.total?.(1234.5)).toBe('1\u00a0234,50 ₽');
	expect(minutes.total?.(1530)).toBe('25:30');
	expect(text.total?.(1234.6)).toBe('1\u00a0235');
});

test('GD-12: total функцией заменяет итог', () => {
	const total = (value: number) => `Итого: ${String(value)}`;
	const column = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Сумма', total }
	]));

	expect(column.total).toBe(total);
	expect(column.total?.(12)).toBe('Итого: 12');
});

test('GD-13: cell, groupTitle, total и width заменяются', () => {
	const total = (value: number) => `Всего: ${String(value)}`;
	const column = first(toGridColumns<{ value: number }>([
		{
			type: 'number',
			field: 'value',
			title: 'Сумма',
			decimals: 2,
			width: 220,
			cell: ({ value }) => `Своё: ${String(value)}`,
			groupTitle: ({ value }) => `Группа: ${String(value)}`,
			total
		}
	]));
	const id = first(toGridColumns<{ value: number }>([
		{ type: 'id', field: 'value', title: 'Id', width: 180 }
	]));

	expect(column.width).toBe(220);
	expect(column.cell({ value: 5 })).toBe('Своё: 5');
	expect(column.groupTitle?.({ value: 5 })).toBe('Группа: 5');
	expect(column.total).toBe(total);
	expect(column.total?.(5)).toBe('Всего: 5');
	expect(id.width).toBe(180);
});

test('GD-13: колонка без type проходит тем же объектом', () => {
	const plain: GridColumn<{ value: number }> = {
		id: 'plain',
		title: 'Обычная',
		cell: ({ value }) => value
	};
	const [column] = toGridColumns<{ value: number }>([plain]);

	expect(column).toBe(plain);
});

test('GD-14: typeDefaults настраивает number, настройка колонки важнее', () => {
	const defaultColor = vi.fn((value: number | null | undefined) => value === null ? null : '#336699');
	const ownColor = vi.fn(() => '#000000');
	const columns = toGridColumns<{ value: number | null }>([
		{ type: 'number', field: 'value', title: 'По умолчанию' },
		{ type: 'number', field: 'value', id: 'own', title: 'Своё', decimals: 0, width: 240, color: ownColor }
	], {
		typeDefaults: {
			number: {
				decimals: 2,
				color: defaultColor,
				width: 180
			}
		}
	});

	const firstColumn = first(columns);
	const ownColumn = columns[1];

	expect(firstColumn.width).toBe(180);
	expect(firstColumn.cell({ value: 1234.5 })).toBe('1\u00a0234,50');
	expect(ownColumn?.width).toBe(240);
	expect(ownColumn?.cell({ value: 1234.5 })).toBe('1\u00a0235');
	expect(firstColumn.cellColor?.({ value: 1234.5 })).toBe('#336699');
	expect(defaultColor).toHaveBeenCalledWith(1234.5, { value: 1234.5 });
	expect(firstColumn.cellColor?.({ value: null })).toBeNull();
	expect(ownColumn?.cellColor?.({ value: 1234.5 })).toBe('#000000');
	expect(ownColor).toHaveBeenCalledWith(1234.5, { value: 1234.5 });
});

test('GD-14: настройки типа могут быть undefined', () => {
	const column = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Число' }
	], {
		typeDefaults: { number: undefined }
	}));

	expect(column.cell({ value: 5 })).toBe('5');
});

test('GD-14: width: undefined у колонки чужую ширину не стирает', () => {
	const column = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Число', width: undefined }
	], {
		typeDefaults: { number: { width: 180 } }
	}));

	expect(column.width).toBe(180);
});

test('GD-20: checkGridQuery с toGridColumns отбрасывает сортировку по actions и группу по id', () => {
	const columns = toGridColumns<{ id: number; name: string }>([
		{ type: 'id', field: 'id', title: 'Id' },
		{ type: 'text', field: 'name', title: 'Имя' },
		{ type: 'actions', id: 'actions', title: 'Действия', cell: () => null }
	]);
	const defaults: GridQuery = {
		page: 1,
		pageSize: 20,
		sort: { columnId: 'name', direction: SortDirection.Asc },
		groups: [{ columnId: 'name', direction: SortDirection.Asc }]
	};
	const checked = checkGridQuery({
		page: 2,
		pageSize: 50,
		sort: { columnId: 'actions', direction: SortDirection.Desc },
		groups: [
			{ columnId: 'actions', direction: SortDirection.Asc },
			{ columnId: 'id', direction: SortDirection.Asc }
		]
	}, defaults, columns);

	expect(checked).toEqual({
		page: 2,
		pageSize: 50,
		sort: defaults.sort,
		groups: []
	});

	const kept = checkGridQuery({
		groups: [
			{ columnId: 'id', direction: SortDirection.Asc },
			{ columnId: 'name', direction: SortDirection.Asc }
		]
	}, defaults, columns);

	expect(kept.groups).toEqual([{ columnId: 'name', direction: SortDirection.Asc }]);
});

test('GX-3: number даёт число и формат по знакам на экране', () => {
	const column = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Число' }
	]));
	const fixed = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Число', decimals: 2 }
	]));

	expect(getExcelColumn(column).cell?.({ value: 1234.5 })).toEqual({ value: 1234.5, format: '#,##0.0' });
	expect(getExcelColumn(column).cell?.({ value: 1234 })).toEqual({ value: 1234, format: '#,##0' });
	expect(getExcelColumn(fixed).cell?.({ value: 1.005 })).toEqual({ value: 1.005, format: '#,##0.00' });
});

test('GX-3: suffix стоит в кавычках формата', () => {
	const percent = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Число', suffix: '%' }
	]));
	const money = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Число', decimals: 2, suffix: ' ₽' }
	]));
	const quoted = first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Число', suffix: 'a"b' }
	]));

	expect(getExcelColumn(percent).cell?.({ value: 12.5 })).toEqual({ value: 12.5, format: '#,##0.0"%"' });
	expect(getExcelColumn(money).cell?.({ value: 1234.5 })).toEqual({ value: 1234.5, format: '#,##0.00" ₽"' });
	expect(getExcelColumn(quoted).cell?.({ value: 1 })).toEqual({ value: 1, format: '#,##0"a"\\""b"' });
});

test('GX-3: minutes и seconds дают долю суток, отрицательные остаются текстом', () => {
	const minutes = getExcelColumn(first(toGridColumns<{ value: number }>([
		{ type: 'minutes', field: 'value', title: 'Минуты' }
	])));
	const seconds = getExcelColumn(first(toGridColumns<{ value: number }>([
		{ type: 'seconds', field: 'value', title: 'Секунды' }
	])));

	expect(minutes.cell?.({ value: 90 })).toEqual({ value: 90 / 1440, format: '[hh]:mm' });
	expect(minutes.cell?.({ value: -90 })).toBe('-01:30');
	expect(seconds.cell?.({ value: 3725 })).toEqual({ value: 3725 / 86400, format: '[hh]:mm:ss' });
	expect(seconds.cell?.({ value: -5 })).toBe('-00:00:05');
	// округляется только вид: иначе сумма ячеек разойдётся с итогом
	expect(seconds.cell?.({ value: 1.4 })).toEqual({ value: 1.4 / 86400, format: '[hh]:mm:ss' });
});

test('GX-3: yesNo пишет Да и Нет текстом', () => {
	const column = getExcelColumn(first(toGridColumns<{ value: boolean }>([
		{ type: 'yesNo', field: 'value', title: 'Готово' }
	])));

	expect(column.cell?.({ value: true })).toBe('Да');
	expect(column.cell?.({ value: false })).toBe('Нет');
});

test('GX-3: id пишет целое число с форматом 0', () => {
	const column = getExcelColumn(first(toGridColumns<{ value: number }>([
		{ type: 'id', field: 'value', title: 'Id' }
	])));

	expect(column.cell?.({ value: 1234567 })).toEqual({ value: 1234567, format: '0' });
});

test('GX-4: date отдаёт местную полночь и формат единицы', () => {
	const day = getExcelColumn(first(toGridColumns<{ value: Date | string }>([
		{ type: 'date', field: 'value', title: 'Дата' }
	])));
	const month = getExcelColumn(first(toGridColumns<{ value: Date | string }>([
		{ type: 'date', field: 'value', title: 'Месяц', unit: DateUnit.Month }
	])));
	const year = getExcelColumn(first(toGridColumns<{ value: Date | string }>([
		{ type: 'date', field: 'value', title: 'Год', unit: DateUnit.Year }
	])));

	expect(day.cell?.({ value: '2026-12-20' })).toEqual({ value: new Date(2026, 11, 20), format: 'dd.mm.yyyy' });
	expect(month.cell?.({ value: '2026-12-20' })).toEqual({ value: new Date(2026, 11, 1), format: 'mmmm yyyy' });
	expect(year.cell?.({ value: '2026-12-20' })).toEqual({ value: new Date(2026, 0, 1), format: 'yyyy' });
	expect(day.cell?.({ value: 'когда-нибудь' })).toBe('когда-нибудь');
});

test('GX-4: dateTime сохраняет время', () => {
	const column = getExcelColumn(first(toGridColumns<{ value: Date | string }>([
		{ type: 'dateTime', field: 'value', title: 'Дата и время' }
	])));

	expect(column.cell?.({ value: '2026-12-20T09:30:00' })).toEqual({
		value: new Date(2026, 11, 20, 9, 30),
		format: 'dd.mm.yyyy hh:mm'
	});
});

test('GX-5: пустые значения дают пустую ячейку даже при empty', () => {
	const yesNo = getExcelColumn(first(toGridColumns<{ value: boolean | null | undefined }>([
		{ type: 'yesNo', field: 'value', title: 'Готово' }
	], { empty: 'знак' })));
	const text = getExcelColumn(first(toGridColumns<{ value: string | null | undefined }>([
		{ type: 'text', field: 'value', title: 'Текст' }
	], { empty: 'знак' })));

	expect(yesNo.cell?.({ value: null })).toBeNull();
	expect(yesNo.cell?.({ value: undefined })).toBeNull();
	expect(text.cell?.({ value: null })).toBeNull();
	expect(text.cell?.({ value: undefined })).toBeNull();
	expect(text.cell?.({ value: '  ' })).toBeNull();
});

test('GX-6: link даёт полный адрес, text заменяет значение', () => {
	const link = getExcelColumn(first(toGridColumns<{ value: string }>([
		{ type: 'link', field: 'value', title: 'Ссылка' }
	])));
	const labelled = getExcelColumn(first(toGridColumns<{ value: string }>([
		{ type: 'link', field: 'value', title: 'Ссылка', text: 'Открыть' }
	])));

	expect(link.cell?.({ value: 'example.com' })).toEqual({ value: 'example.com', href: 'https://example.com' });
	expect(labelled.cell?.({ value: 'example.com' })).toEqual({ value: 'Открыть', href: 'https://example.com' });
});

test('GX-6: image с data: не становится ссылкой', () => {
	const image = getExcelColumn(first(toGridColumns<{ value: string }>([
		{ type: 'image', field: 'value', title: 'Картинка' }
	])));

	expect(image.cell?.({ value: 'data:image/png;base64,AAAA' })).toBeNull();
	expect(image.cell?.({ value: 'https://example.com/a.png' })).toEqual({
		value: 'https://example.com/a.png',
		href: 'https://example.com/a.png'
	});
});

test('GX-8: href колонки попадает в ячейку, у пустого значения ссылки нет', () => {
	const cell = getExcelColumn(first(toGridColumns<{ id: number; name: string | null }>([
		{ type: 'text', field: 'name', title: 'Имя', href: ({ id }) => `/orders/${String(id)}` }
	]))).cell;

	expect(cell?.({ id: 1, name: 'Анна' })).toEqual({ value: 'Анна', href: '/orders/1' });
	expect(cell?.({ id: 1, name: null })).toBeNull();
	expect(cell?.({ id: 1, name: '  ' })).toBeNull();
});

test('GX-8: excel.cell заменяет значение, ссылка колонки остаётся, href: null её убирает', () => {
	const replaced = getExcelColumn(first(toGridColumns<{ id: number; name: string }>([
		{
			type: 'text',
			field: 'name',
			title: 'Имя',
			href: ({ id }) => `/orders/${String(id)}`,
			excel: { cell: () => 'Своё' }
		}
	]))).cell;
	const unlinked = getExcelColumn(first(toGridColumns<{ id: number; name: string }>([
		{
			type: 'text',
			field: 'name',
			title: 'Имя',
			href: ({ id }) => `/orders/${String(id)}`,
			excel: { cell: () => ({ value: 'Своё', href: null }) }
		}
	]))).cell;

	expect(replaced?.({ id: 7, name: 'Анна' })).toEqual({ value: 'Своё', href: '/orders/7' });
	expect(unlinked?.({ id: 7, name: 'Анна' })).toEqual({ value: 'Своё', href: null });
});

test('GX-11: итог складывает числа, пропуская null и NaN', () => {
	const total = getExcelTotal(first(toGridColumns<{ value: number | null }>([
		{ type: 'number', field: 'value', title: 'Сумма', decimals: 2, total: true }
	])));

	expect(total([{ value: 0.1 }, { value: 0.2 }, { value: null }, { value: Number.NaN }])).toEqual({
		value: 0.3,
		format: '#,##0.00'
	});
});

test('GX-11: без total у колонки нет итога в файле', () => {
	const column = getExcelColumn(first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Сумма' }
	])));

	expect(column.total).toBeUndefined();
});

test('GX-11: excel.total: false убирает итог, своя функция заменяет', () => {
	const removed = getExcelColumn(first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Сумма', total: true, excel: { total: false } }
	]))).total;
	const own = (rows: readonly { value: number }[]) => `Строк: ${String(rows.length)}`;
	const custom = getExcelTotal(first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Сумма', total: true, excel: { total: own } }
	])));

	expect(removed).toBe(false);
	expect(custom).toBe(own);
	expect(custom([{ value: 1 }, { value: 2 }])).toBe('Строк: 2');
});

test('GX-11: со своей excel.cell складываются числа из файла', () => {
	const getTotal = (cell: (row: { value: number }) => ExcelCell | ExcelValue) => getExcelTotal(first(toGridColumns<{ value: number }>([
		{ type: 'number', field: 'value', title: 'Сумма', total: true, excel: { cell } }
	])))([{ value: 1000 }, { value: 2000 }]);

	expect(getTotal(({ value }) => value / 1000)).toEqual({ value: 3, format: undefined });
	expect(getTotal(({ value }) => ({ value: value / 1000, format: '0.0' }))).toEqual({ value: 3, format: '0.0' });
	// скрытое значение в итог не попадает
	expect(getTotal(({ value }) => value > 1000 ? value : null)).toEqual({ value: 2000, format: undefined });
	expect(getTotal(({ value }) => ({ value: value / 0, format: '0.0' }))).toEqual({ value: 3000, format: '#,##0' });
	// текст не сложить, остаётся сумма значений
	expect(getTotal(({ value }) => `${String(value)} шт.`)).toEqual({ value: 3000, format: '#,##0' });
});

test('GX-11: у text с total: true итога в файле нет', () => {
	const column = first(toGridColumns<{ value: number }>([
		{ type: 'text', field: 'value', title: 'Текст', total: true }
	]));

	expect(column.total?.(5)).toBe('5');
	expect(getExcelColumn(column).total).toBeUndefined();
});

test('GX-2: у колонки actions нет настроек Excel', () => {
	const column = first(toGridColumns<{ id: number }>([
		{ type: 'actions', id: 'actions', title: 'Действия', cell: () => null }
	]));

	expect(column.excel).toBe(false);
});
