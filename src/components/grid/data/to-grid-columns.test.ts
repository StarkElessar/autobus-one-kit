import { expect, test, vi } from 'vitest';

import { DateUnit } from '#internal/date/date';

import {
	checkGridQuery,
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
