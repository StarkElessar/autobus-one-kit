import '#styles/tokens.css';

import { useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { KitProvider } from '#components/kit-provider';
import { Menu } from '#components/menu';
import { NumericInput } from '#components/numeric-input';
import { applyTheme } from '#storybook/themes';

import {
	type ColumnTypeDefaults,
	type DataColumn,
	DataGrid,
	type GridQuery,
	type RowChange,
	SortDirection,
	useGridCellEditing,
	useGridRowDrag
} from '../index';

interface Row {
	id: number;
	name: string | null | undefined;
	city: string | null;
	amount: number | null;
	duration: number | null;
	elapsed: number | null;
	day: Date | string | null;
	createdAt: Date | string | null;
	active: boolean | null | undefined;
	site: string | null;
	html: string | null;
	image: string | null;
	note: string | null;
}

const makeRow = (patch: Partial<Row> = {}): Row => ({
	id: 1,
	name: 'Анна',
	city: 'Минск',
	amount: 1234.5,
	duration: 1530,
	elapsed: 3723,
	day: '2026-12-19',
	createdAt: '2026-12-19T09:30:00',
	active: true,
	site: 'example.com',
	html: '<b>Да</b>',
	image: null,
	note: 'Текст',
	...patch
});

const getRowKey = ({ id }: Row) => id;

const table = (name = 'Заказы') => page.getByRole('table', { name }).element() as HTMLTableElement;
const lines = (name = 'Заказы') => [...table(name).querySelectorAll('tbody tr[data-index]')] as HTMLTableRowElement[];
const rowAt = (index: number, name = 'Заказы') => lines(name)[index] as HTMLTableRowElement;
const columnIndex = (columnId: string, name = 'Заказы') => [...(table(name).tHead?.rows[0]?.cells ?? [])]
	.findIndex((head) => head.dataset.column === columnId);
const cell = (rowIndex: number, columnId: string, name = 'Заказы') =>
	rowAt(rowIndex, name).cells[columnIndex(columnId, name)] as HTMLElement;
const footerCell = (columnId: string) => table().tFoot?.rows[0]?.cells[columnIndex(columnId)] as HTMLElement;
const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const rectOf = (element: Element) => element.getBoundingClientRect();
const centerOf = (element: Element) => {
	const rect = rectOf(element);

	return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
};
const pointerAt = (target: EventTarget, type: string, init: PointerEventInit = {}) =>
	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		button: 0,
		buttons: 1,
		pointerType: 'mouse',
		...init
	}));

const rgbText = (color: string) => {
	const canvas = document.createElement('canvas');
	const context = canvas.getContext('2d');

	if (!context) {
		throw new Error('Нет контекста canvas');
	}

	canvas.width = 1;
	canvas.height = 1;
	context.fillStyle = '#000000';
	context.fillStyle = color;
	context.fillRect(0, 0, 1, 1);
	const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;

	return `rgb(${String(red)}, ${String(green)}, ${String(blue)})`;
};

const svgImage = (width: number, height: number) => `data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns='http://www.w3.org/2000/svg' width='${String(width)}' height='${String(height)}'>`
	+ `<rect width='${String(width)}' height='${String(height)}' fill='#2563eb'/></svg>`
)}`;

const toneColors: Record<string, string> = {
	'Тёмный': '#003366',
	'Светлый': '#ffff00'
};
const toneColor = (value: string | number | null | undefined) =>
	typeof value === 'string' ? toneColors[value] ?? null : null;

const queryRows: Row[] = Array.from({ length: 60 }, (_, index) => makeRow({
	id: index + 1,
	name: `Строка ${String(index + 1)}`,
	city: index % 2 ? 'Минск' : 'Казань'
}));
const queryColumns: Array<DataColumn<Row>> = [
	{ type: 'id', field: 'id', title: 'Id' },
	{ type: 'text', field: 'name', title: 'Имя' },
	{ type: 'text', field: 'city', title: 'Город' }
];

interface PageQuery extends GridQuery {
	search?: string | undefined;
}

interface QueryExampleProps {
	initial?: PageQuery;
	onQueryChange: (query: PageQuery) => void;
}

function QueryExample({
	initial = { page: 1, pageSize: 20, search: 'анна' },
	onQueryChange
}: QueryExampleProps) {
	const [query, setQuery] = useState<PageQuery>(initial);

	return (
		<div style={{ inlineSize: 700 }}>
			<DataGrid
				aria-label='Заказы'
				columns={queryColumns}
				rows={queryRows}
				getRowKey={getRowKey}
				query={query}
				onQueryChange={(next) => {
					onQueryChange(next);
					setQuery(next);
				}}
				total={100}
				height={200}
			/>
		</div>
	);
}

const editingColumns: Array<DataColumn<Row>> = [
	{ type: 'id', field: 'id', title: 'Id', width: 60 },
	{ type: 'text', field: 'name', title: 'Имя', width: 200 },
	{
		type: 'number',
		field: 'amount',
		title: 'Сумма',
		width: 140,
		edit: ({ row, change }) => (
			<NumericInput
				aria-label='Сумма'
				value={row.amount}
				onValueChange={(amount) => {
					change({ amount: amount ?? 0 });
				}}
			/>
		)
	}
];

interface EditingExampleProps {
	initial: readonly Row[];
	onSave: (changes: ReadonlyArray<RowChange<Row>>) => Promise<void>;
}

function EditingExample({
	initial,
	onSave
}: EditingExampleProps) {
	const [rows, setRows] = useState<readonly Row[]>(initial);
	const editing = useGridCellEditing<Row>({
		rows,
		getRowKey,
		onSave: async (changes) => {
			await onSave(changes);
			const saved = changes[0]?.row;

			if (saved) {
				setRows((previous) => previous.map((row) => row.id === saved.id ? saved : row));
			}
		}
	});

	return (
		<div style={{ inlineSize: 600 }}>
			<DataGrid
				aria-label='Заказы'
				columns={editingColumns}
				rows={rows}
				getRowKey={getRowKey}
				height={250}
				features={[editing.feature]}
			/>
		</div>
	);
}

const dragColumns: Array<DataColumn<Row>> = [
	{ type: 'id', field: 'id', title: 'Id', width: 60 },
	{ type: 'text', field: 'name', title: 'Имя', width: 200 }
];

function DragExample() {
	const [rows, setRows] = useState<readonly Row[]>(() => [
		makeRow({ id: 1, name: 'Строка 1' }),
		makeRow({ id: 2, name: 'Строка 2' }),
		makeRow({ id: 3, name: 'Строка 3' })
	]);
	const drag = useGridRowDrag<Row>({
		rows,
		getRowKey,
		onReorder: (next) => {
			setRows([...next]);
		}
	});

	return (
		<div style={{ inlineSize: 600 }}>
			<DataGrid
				aria-label='Заказы'
				columns={dragColumns}
				rows={rows}
				getRowKey={getRowKey}
				height={250}
				features={[drag]}
			/>
		</div>
	);
}

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('GD-1: numberFormat из KitProvider применяется в ячейках', async () => {
	const columns: Array<DataColumn<Row>> = [
		{ type: 'number', field: 'amount', title: 'Число', decimals: 2, suffix: '%' }
	];

	await render(
		<KitProvider numberFormat={{ group: ',', decimal: '.' }}>
			<DataGrid aria-label='Заказы' columns={columns} rows={[makeRow({ amount: 1234.5 })]} getRowKey={getRowKey} height={200}/>
		</KitProvider>
	);

	expect(cell(0, 'amount').textContent).toBe('1,234.50%');
});

test('GD-2: date и dateTime показывают Date, строку ISO и непонятную строку', async () => {
	const rows = [
		makeRow({ id: 1, day: new Date(2026, 11, 19), createdAt: new Date(2026, 11, 19, 9, 30) }),
		makeRow({ id: 2, day: '2026-12-19', createdAt: '2026-12-19T09:30:00' }),
		makeRow({ id: 3, day: 'когда-нибудь', createdAt: 'когда-нибудь' })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'date', field: 'day', title: 'Дата' },
		{ type: 'dateTime', field: 'createdAt', title: 'Дата и время' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>);

	expect(cell(0, 'day').textContent).toBe('19.12.2026');
	expect(cell(0, 'createdAt').textContent).toBe('19.12.2026 09:30');
	expect(cell(1, 'day').textContent).toBe('19.12.2026');
	expect(cell(1, 'createdAt').textContent).toBe('19.12.2026 09:30');
	expect(cell(2, 'day').textContent).toBe('когда-нибудь');
	expect(cell(2, 'createdAt').textContent).toBe('когда-нибудь');
});

test('GD-3: yesNo показывается на языке KitProvider', async () => {
	const rows = [makeRow({ id: 1, active: true }), makeRow({ id: 2, active: false })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'yesNo', field: 'active', title: 'Готово' }
	];
	const view = (locale: string) => (
		<KitProvider locale={locale}>
			<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>
		</KitProvider>
	);
	const screen = await render(view('ru'));

	expect(cell(0, 'active').textContent).toBe('Да');
	expect(cell(1, 'active').textContent).toBe('Нет');

	await screen.rerender(view('en'));
	expect(cell(0, 'active').textContent).toBe('Yes');
	expect(cell(1, 'active').textContent).toBe('No');
});

test('GD-4: пустые значения дают empty, ноль и false не пустые, свой empty важнее общего', async () => {
	const rows = [
		makeRow({ id: 1, name: null, amount: 0, active: false }),
		makeRow({ id: 2, name: undefined, amount: null, active: null }),
		makeRow({ id: 3, name: '', amount: null, active: null }),
		makeRow({ id: 4, name: '  ', amount: null, active: null })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' },
		{ type: 'text', field: 'name', id: 'own', title: 'Своё', empty: 'Своё' },
		{ type: 'number', field: 'amount', title: 'Число' },
		{ type: 'yesNo', field: 'active', title: 'Да/Нет' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} empty='—' height={250}/>);

	for (const rowIndex of [0, 1, 2, 3]) {
		expect(cell(rowIndex, 'name').textContent).toBe('—');
		expect(cell(rowIndex, 'own').textContent).toBe('Своё');
	}

	expect(cell(0, 'amount').textContent).toBe('0');
	expect(cell(0, 'active').textContent).toBe('Нет');
	expect(cell(1, 'amount').textContent).toBe('—');
	expect(cell(1, 'active').textContent).toBe('—');
});

test('GD-4: без empty пустая ячейка пустая', async () => {
	const rows = [makeRow({ id: 1, name: null, amount: null, active: null })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' },
		{ type: 'number', field: 'amount', title: 'Число' },
		{ type: 'yesNo', field: 'active', title: 'Да/Нет' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>);

	expect(cell(0, 'name').textContent).toBe('');
	expect(cell(0, 'amount').textContent).toBe('');
	expect(cell(0, 'active').textContent).toBe('');
});

test('GD-5: href делает значение ссылкой, newTab false открывает в этой же вкладке', async () => {
	const rows = [
		makeRow({ id: 1, name: 'Анна', amount: 1234.5 }),
		makeRow({ id: 2, name: null, amount: 1234.5 })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя', href: ({ id }) => `/orders/${String(id)}` },
		{ type: 'number', field: 'amount', title: 'Сумма', decimals: 2, href: ({ id }) => `/orders/${String(id)}` },
		{ type: 'text', field: 'name', id: 'same', title: 'Там же', href: ({ id }) => `/orders/${String(id)}`, newTab: false },
		{ type: 'text', field: 'name', id: 'missing', title: 'Нет адреса', href: ({ id }) => id === 1 ? null : '' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>);

	const nameLink = cell(0, 'name').querySelector('a');
	const amountLink = cell(0, 'amount').querySelector('a');
	const sameLink = cell(0, 'same').querySelector('a');

	expect(nameLink?.getAttribute('href')).toBe('/orders/1');
	expect(nameLink?.getAttribute('target')).toBe('_blank');
	expect(nameLink?.textContent).toBe('Анна');
	expect(amountLink?.getAttribute('href')).toBe('/orders/1');
	expect(amountLink?.textContent).toBe('1\u00a0234,50');
	expect(sameLink?.getAttribute('href')).toBe('/orders/1');
	expect(sameLink?.hasAttribute('target')).toBe(false);
	expect(cell(0, 'missing').querySelector('a')).toBeNull();
	expect(cell(0, 'missing').textContent).toBe('Анна');
	expect(cell(1, 'missing').querySelector('a')).toBeNull();
	expect(cell(1, 'missing').textContent).toBe('');
	expect(cell(1, 'name').querySelector('a')).toBeNull();
	expect(cell(1, 'name').textContent).toBe('');
});

test('GD-5: линия под ссылкой появляется при наведении', async () => {
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя', href: () => '/a' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={[makeRow()]} getRowKey={getRowKey} height={200}/>);
	const link = cell(0, 'name').querySelector('a') as HTMLElement;

	await userEvent.hover(table().tHead as HTMLElement);
	expect(getComputedStyle(link).textDecorationLine).toBe('none');
	await userEvent.hover(link);
	expect(getComputedStyle(link).textDecorationLine).toBe('underline');
});

test('GD-6: link подставляет https://, адреса сайта не меняет, text заменяет адрес', async () => {
	const cases = [
		{ site: 'example.com', href: 'https://example.com' },
		{ site: 'https://example.com/a', href: 'https://example.com/a' },
		{ site: '/orders/1', href: '/orders/1' },
		{ site: 'mailto:a@example.com', href: 'mailto:a@example.com' },
		{ site: '//example.com', href: '//example.com' },
		{ site: './orders/1', href: './orders/1' },
		{ site: '../orders/1', href: '../orders/1' },
		{ site: 'example.com:8080/a', href: 'https://example.com:8080/a' }
	];
	const rows = cases.map(({ site }, index) => makeRow({ id: index + 1, site }));
	const columns: Array<DataColumn<Row>> = [
		{ type: 'link', field: 'site', title: 'Ссылка' },
		{ type: 'link', field: 'site', id: 'label', title: 'С подписью', text: 'Открыть' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={250}/>);

	for (const [index, { site, href }] of cases.entries()) {
		const link = cell(index, 'site').querySelector('a');

		expect(link?.getAttribute('href')).toBe(href);
		expect(link?.textContent).toBe(site);
	}

	expect(cell(0, 'label').querySelector('a')?.getAttribute('href')).toBe('https://example.com');
	expect(cell(0, 'label').textContent).toBe('Открыть');
});

test('GD-7: без sanitizeHtml виден текст с переносом, тегов и скрипта нет', async () => {
	const source = '<b>Да</b><br>нет<script>window.x=1</script>';
	const rows = [makeRow({ id: 1, html: source })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'html', field: 'html', title: 'Разметка' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>);
	const content = cell(0, 'html');

	expect(content.textContent).toBe('Да\nнет');
	expect(content.querySelector('b')).toBeNull();
	expect(content.querySelector('script')).toBeNull();
	expect('x' in window).toBe(false);
	const span = content.querySelector('span');

	expect(span).not.toBeNull();
	expect(getComputedStyle(span as HTMLElement).whiteSpace).toBe('pre-line');
});

test('GD-7: sanitizeHtml получает исходную строку и показывается её ответ', async () => {
	const source = '<b>Да</b><script>window.x=1</script>';
	const sanitizeHtml = vi.fn((html: string) => `<em>Очищено: ${String(html.length)}</em>`);
	const rows = [makeRow({ id: 1, html: source })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'html', field: 'html', title: 'Разметка' }
	];

	await render(
		<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} sanitizeHtml={sanitizeHtml} height={200}/>
	);

	const content = cell(0, 'html');

	expect(sanitizeHtml).toHaveBeenCalledWith(source);
	expect(content.querySelector('em')?.textContent).toBe(`Очищено: ${String(source.length)}`);
	expect(content.querySelector('b')).toBeNull();
	expect(content.querySelector('script')).toBeNull();
});

test('GD-8: multiline сохраняет переносы строк и делает строку выше text', async () => {
	const rows = [
		makeRow({ id: 1, note: 'Первая\nВторая', name: 'Первая Вторая' }),
		makeRow({ id: 2, note: 'Первая Вторая', name: 'Первая Вторая' })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'multiline', field: 'note', title: 'Многострочный', width: 300, stretch: false },
		{ type: 'text', field: 'name', title: 'Текст', width: 300, stretch: false }
	];

	await render(
		<div style={{ inlineSize: 700 }}>
			<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height='content'/>
		</div>
	);

	expect(rectOf(rowAt(0)).height).toBeGreaterThan(rectOf(rowAt(1)).height);
	expect(cell(0, 'note').textContent).toBe('Первая\nВторая');
	const span = cell(0, 'note').querySelector('span');

	expect(span).not.toBeNull();
	expect(getComputedStyle(span as HTMLElement).whiteSpace).toBe('pre-line');
});

test('GD-8: image одной высоты до загрузки и после, alt равен названию колонки', async () => {
	const rows = [
		makeRow({ id: 1, image: svgImage(40, 120) }),
		makeRow({ id: 2, image: svgImage(240, 30) })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'image', field: 'image', title: 'Фото' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={250}/>);

	const findImage = (rowIndex: number) => {
		const image = cell(rowIndex, 'image').querySelector('img');

		if (!(image instanceof HTMLImageElement)) {
			throw new Error('Нет картинки');
		}

		return image;
	};
	const first = findImage(0);
	const second = findImage(1);

	expect(first.alt).toBe('Фото');
	expect(second.alt).toBe('Фото');
	const firstBefore = rectOf(first).height;
	const secondBefore = rectOf(second).height;

	expect(firstBefore).toBeGreaterThan(0);
	expect(firstBefore).toBeCloseTo(secondBefore, 0);
	await expect.poll(() => first.complete && first.naturalWidth > 0 && second.complete && second.naturalWidth > 0).toBe(true);

	const firstAfter = rectOf(first).height;
	const secondAfter = rectOf(second).height;

	expect(firstAfter).toBeCloseTo(firstBefore, 0);
	expect(secondAfter).toBeCloseTo(secondBefore, 0);
	expect(firstAfter).toBeCloseTo(secondAfter, 0);
});

test('GD-8: actions не сортируется и не группируется, кнопка не выделяет строку', async () => {
	const onClick = vi.fn();
	const rows = [makeRow({ id: 1, name: 'Анна' })];
	const query: GridQuery = { page: 1, pageSize: 20 };
	const onQueryChange = vi.fn();
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' },
		{
			type: 'actions',
			id: 'actions',
			title: 'Действия',
			cell: () => <button type='button' onClick={onClick}>Нажать</button>
		}
	];

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			query={query}
			onQueryChange={onQueryChange}
			total={rows.length}
			height={200}
		/>
	);

	const actionsHead = table().tHead?.querySelector('th[data-column="actions"]') as HTMLElement;
	const sortButtons = [...actionsHead.querySelectorAll('button')].filter((button) => button.textContent === 'Действия');

	expect(sortButtons).toEqual([]);
	await userEvent.click(actionsHead);
	expect(onQueryChange).not.toHaveBeenCalled();

	await page.getByRole('button', { name: 'Меню столбца: Действия' }).click();
	expect(page.getByRole('menuitem', { name: 'Группировать по столбцу' }).query()).toBeNull();
	await userEvent.keyboard('{Escape}');

	await userEvent.click(page.getByRole('button', { name: 'Нажать' }));
	expect(onClick).toHaveBeenCalledOnce();
	expect(rowAt(0).hasAttribute('data-selected')).toBe(false);
});

test('GD-9: заливка видна, текст на тёмном белый, на светлом чёрный, в выбранной строке заливка остаётся', async () => {
	const rows = [
		makeRow({ id: 1, city: 'Тёмный' }),
		makeRow({ id: 2, city: 'Светлый' })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'city', title: 'Город', color: toneColor, width: 140 }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>);

	const darkCell = cell(0, 'city');
	const lightCell = cell(1, 'city');

	expect(darkCell.hasAttribute('data-filled')).toBe(true);
	expect(getComputedStyle(darkCell).backgroundImage).toContain(rgbText('#003366'));
	expect(getComputedStyle(lightCell).backgroundImage).toContain(rgbText('#ffff00'));
	expect(rgbText(getComputedStyle(darkCell).color)).toBe(rgbText('white'));
	expect(rgbText(getComputedStyle(lightCell).color)).toBe(rgbText('black'));

	await userEvent.click(darkCell);
	expect(rowAt(0).hasAttribute('data-selected')).toBe(true);
	expect(getComputedStyle(cell(0, 'city')).backgroundImage).toContain(rgbText('#003366'));
});

test.for([
	['#ff0000', 'black'],
	['#ff0800', 'black'],
	['oklch(0.6 0.2 30)', 'black'],
	['#0000ff', 'white'],
	['#4a4a4a', 'white'],
	['#4c4c4c', 'black']
] as const)('GD-9: белый текст только на почти чёрной заливке: на %s он %s', async ([fill, text]) => {
	const columns: Array<DataColumn<Row>> = [{ type: 'text', field: 'city', title: 'Город', color: () => fill }];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={[makeRow({ id: 1 })]} getRowKey={getRowKey} height={200}/>);

	// точное значение: выход за пределы на HDR-экране светился бы ярче белого
	expect(getComputedStyle(cell(0, 'city')).color).toBe(text === 'white' ? 'color(srgb 1 1 1)' : 'color(srgb 0 0 0)');
});

test('GD-9: ссылка на заливке читается и в ячейке, которую можно править', async () => {
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'city', title: 'Город', color: toneColor, href: () => '/a' },
		{ type: 'text', field: 'city', id: 'edited', title: 'Правка', color: toneColor, href: () => '/a', edit: () => null }
	];

	const rows = [makeRow({ id: 1, city: 'Тёмный' })];

	function EditedLinks() {
		const { feature } = useGridCellEditing<Row>({ rows, getRowKey, onSave: () => Promise.resolve() });

		return <DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} features={[feature]} height={200}/>;
	}

	await render(<EditedLinks/>);

	for (const columnId of ['city', 'edited']) {
		expect(rgbText(getComputedStyle(cell(0, columnId).querySelector('a') as HTMLElement).color)).toBe(rgbText('white'));
	}
});

test('GD-9: закреплённая колонка с заливкой остаётся на месте при прокрутке', async () => {
	const rows = [makeRow({ id: 1, city: 'Тёмный', name: 'Анна' })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'city', title: 'Закреплённая', color: toneColor, pinned: true, width: 200, stretch: false },
		{ type: 'text', field: 'name', title: 'Имя', width: 500, stretch: false }
	];

	await render(
		<div style={{ inlineSize: 320 }}>
			<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>
		</div>
	);

	const pinned = cell(0, 'city');
	const left = rectOf(pinned).left;

	expect(getComputedStyle(pinned).position).toBe('sticky');
	expect(pinned.hasAttribute('data-pinned')).toBe(true);
	expect(getComputedStyle(pinned).backgroundImage).toContain(rgbText('#003366'));

	const scroller = table().parentElement as HTMLElement;

	scroller.scrollLeft = 200;
	await frames();
	expect(scroller.scrollLeft).toBeGreaterThan(0);
	expect(rectOf(cell(0, 'city')).left).toBeCloseTo(left, 0);
});

test('GD-9: обновлённая строка получает новый цвет, color вызывается и для null, при null заливки нет', async () => {
	const color = vi.fn((value: string | number | null | undefined) =>
		value === 'Тёмный' ? '#003366' : value === 'Светлый' ? '#ffff00' : null);
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'city', title: 'Город', color }
	];
	const firstRow = makeRow({ id: 1, city: 'Тёмный' });
	const emptyRow = makeRow({ id: 2, city: null });
	const updatedRow = makeRow({ id: 1, city: 'Светлый' });
	const clearedRow = makeRow({ id: 1, city: 'Без цвета' });
	const screen = await render(
		<DataGrid aria-label='Заказы' columns={columns} rows={[firstRow, emptyRow]} getRowKey={getRowKey} height={200}/>
	);

	expect(cell(0, 'city').hasAttribute('data-filled')).toBe(true);
	expect(getComputedStyle(cell(0, 'city')).backgroundImage).toContain(rgbText('#003366'));
	expect(cell(1, 'city').hasAttribute('data-filled')).toBe(false);
	expect(color).toHaveBeenCalledWith(null, emptyRow);

	await screen.rerender(
		<DataGrid aria-label='Заказы' columns={columns} rows={[updatedRow, emptyRow]} getRowKey={getRowKey} height={200}/>
	);
	expect(cell(0, 'city').hasAttribute('data-filled')).toBe(true);
	expect(getComputedStyle(cell(0, 'city')).backgroundImage).toContain(rgbText('#ffff00'));
	expect(color).toHaveBeenCalledWith('Светлый', updatedRow);

	await screen.rerender(
		<DataGrid aria-label='Заказы' columns={columns} rows={[clearedRow, emptyRow]} getRowKey={getRowKey} height={200}/>
	);
	expect(cell(0, 'city').hasAttribute('data-filled')).toBe(false);
	expect(cell(1, 'city').hasAttribute('data-filled')).toBe(false);
});

test('GD-11: заголовок группы показывает число без ссылки, пустое значение как ячейка', async () => {
	const rows = [
		makeRow({ id: 1, amount: 1234.5 }),
		makeRow({ id: 2, amount: 1234.5 })
	];
	const columns: Array<DataColumn<Row>> = [
		{
			type: 'number',
			field: 'amount',
			title: 'Сумма',
			decimals: 2,
			href: ({ id }) => `/orders/${String(id)}`
		}
	];
	const query: GridQuery = {
		page: 1,
		pageSize: 20,
		groups: [{ columnId: 'amount', direction: SortDirection.Asc }]
	};

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			query={query}
			onQueryChange={vi.fn()}
			total={rows.length}
			height={250}
		/>
	);

	const groupRow = page.getByRole('button', { name: 'Свернуть группу' }).element().closest('tr') as HTMLTableRowElement;

	expect(groupRow.textContent).toContain('1\u00a0234,50');
	expect(groupRow.textContent).toContain('всего: 2');
	expect(groupRow.querySelector('a')).toBeNull();
	expect(cell(1, 'amount').querySelector('a')?.textContent).toBe('1\u00a0234,50');
});

test('GD-11: заголовок группы пустого значения показывает empty', async () => {
	const rows = [
		makeRow({ id: 1, name: null }),
		makeRow({ id: 2, name: '' })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' }
	];
	const query: GridQuery = {
		page: 1,
		pageSize: 20,
		groups: [{ columnId: 'name', direction: SortDirection.Asc }]
	};

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			empty='—'
			query={query}
			onQueryChange={vi.fn()}
			total={rows.length}
			height={250}
		/>
	);

	const groupRow = page.getByRole('button', { name: 'Свернуть группу' }).element().closest('tr') as HTMLTableRowElement;

	expect(groupRow.textContent).toContain('—');
	expect(groupRow.textContent).toContain('всего: 2');
	expect(groupRow.querySelector('a')).toBeNull();
});

test('GD-11: groupable false убирает группировку из меню, явное groupable true у id разрешает', async () => {
	const rows = [makeRow({ id: 1, name: 'Анна' })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'id', field: 'id', title: 'Id' },
		{ type: 'id', field: 'id', id: 'allowed', title: 'Можно', groupable: true },
		{ type: 'text', field: 'name', title: 'Нельзя', groupable: false }
	];
	const query: GridQuery = { page: 1, pageSize: 20 };

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			query={query}
			onQueryChange={vi.fn()}
			total={rows.length}
			height={200}
		/>
	);

	await page.getByRole('button', { name: 'Меню столбца: Id' }).click();
	expect(page.getByRole('menuitem', { name: 'Группировать по столбцу' }).query()).toBeNull();
	await userEvent.keyboard('{Escape}');

	await page.getByRole('button', { name: 'Меню столбца: Нельзя' }).click();
	expect(page.getByRole('menuitem', { name: 'Группировать по столбцу' }).query()).toBeNull();
	await userEvent.keyboard('{Escape}');

	await page.getByRole('button', { name: 'Меню столбца: Можно' }).click();
	await expect.element(page.getByRole('menuitem', { name: 'Группировать по столбцу' })).toBeVisible();
	await userEvent.keyboard('{Escape}');
});

test('GD-12: итоги показываются в том же виде, что значения колонок', async () => {
	const rows = [makeRow({ id: 1, name: 'Анна', amount: 1234.5, duration: 1530 })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'number', field: 'amount', title: 'Сумма', decimals: 2, suffix: ' ₽', total: true },
		{ type: 'minutes', field: 'duration', title: 'Минуты', total: true },
		{ type: 'text', field: 'name', title: 'Имя', total: true }
	];

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			totals={{ amount: 1234.5, duration: 1530, name: 1234.6 }}
			height={200}
		/>
	);

	expect(footerCell('amount').textContent).toBe('1\u00a0234,50 ₽');
	expect(footerCell('duration').textContent).toBe('25:30');
	expect(footerCell('name').textContent).toBe('1\u00a0235');
});

test('GD-12: без totals строки итогов нет, null оставляет под неё место', async () => {
	const rows = [makeRow({ id: 1 })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'number', field: 'amount', title: 'Сумма', total: true }
	];
	const view = (totals?: null) => (
		<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} totals={totals} height={200}/>
	);
	const screen = await render(view());

	expect(table().tFoot).toBeNull();

	await screen.rerender(view(null));
	expect(table().tFoot).not.toBeNull();
});

test('GD-14: typeDefaults задаёт number decimals и color, настройка колонки важнее', async () => {
	const typeDefaults: ColumnTypeDefaults = {
		number: {
			decimals: 2,
			color: () => '#003366'
		}
	};
	const rows = [makeRow({ id: 1, amount: 1234.5 })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'number', field: 'amount', title: 'По умолчанию' },
		{ type: 'number', field: 'amount', id: 'own', title: 'Своё', decimals: 0, color: () => '#ffff00' }
	];

	await render(
		<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} typeDefaults={typeDefaults} height={200}/>
	);

	expect(cell(0, 'amount').textContent).toBe('1\u00a0234,50');
	expect(getComputedStyle(cell(0, 'amount')).backgroundImage).toContain(rgbText('#003366'));
	expect(cell(0, 'own').textContent).toBe('1\u00a0235');
	expect(getComputedStyle(cell(0, 'own')).backgroundImage).toContain(rgbText('#ffff00'));
});

test('GD-15: сортировка, группы, страница и размер меняют один query, сохраняя чужие поля', async () => {
	const onQueryChange = vi.fn<(query: PageQuery) => void>();
	const initial: PageQuery = { page: 2, pageSize: 20, search: 'анна' };

	await render(<QueryExample initial={initial} onQueryChange={onQueryChange}/>);

	await userEvent.click(page.getByRole('button', { name: 'Город', exact: true }));
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({
		page: 1,
		pageSize: 20,
		search: 'анна',
		sort: { columnId: 'city', direction: SortDirection.Asc }
	});

	onQueryChange.mockClear();
	await page.getByRole('button', { name: 'Меню столбца: Город' }).click();
	await page.getByRole('menuitem', { name: 'Группировать по столбцу' }).click();
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({
		page: 1,
		pageSize: 20,
		search: 'анна',
		sort: { columnId: 'city', direction: SortDirection.Asc },
		groups: [{ columnId: 'city', direction: SortDirection.Asc }]
	});

	onQueryChange.mockClear();
	await userEvent.click(page.getByRole('button', { name: 'Страница 3', exact: true }));
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({
		page: 3,
		pageSize: 20,
		search: 'анна',
		sort: { columnId: 'city', direction: SortDirection.Asc },
		groups: [{ columnId: 'city', direction: SortDirection.Asc }]
	});

	onQueryChange.mockClear();
	await userEvent.click(page.getByRole('combobox', { name: 'элементов на странице' }));
	await userEvent.click(page.getByRole('option', { name: '10', exact: true }));
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({
		page: 1,
		pageSize: 10,
		search: 'анна',
		sort: { columnId: 'city', direction: SortDirection.Asc },
		groups: [{ columnId: 'city', direction: SortDirection.Asc }]
	});
});

test('GD-15: новый query прокручивает строки к началу', async () => {
	const onQueryChange = vi.fn<(query: PageQuery) => void>();

	await render(<QueryExample initial={{ page: 1, pageSize: 20, search: 'анна' }} onQueryChange={onQueryChange}/>);
	const scroller = table().parentElement as HTMLElement;

	scroller.scrollTop = 600;
	await frames();
	expect(scroller.scrollTop).toBeGreaterThan(0);

	await userEvent.click(page.getByRole('button', { name: 'Город', exact: true }));
	await expect.poll(() => scroller.scrollTop).toBe(0);

	scroller.scrollTop = 600;
	await frames();
	expect(scroller.scrollTop).toBeGreaterThan(0);

	await userEvent.click(page.getByRole('button', { name: 'Страница 2', exact: true }));
	await expect.poll(() => scroller.scrollTop).toBe(0);
});

test('GD-16: без query нет сортировки, групп и страниц, выбор и меню колонок работают', async () => {
	const rows = [
		makeRow({ id: 1, name: 'Анна', city: 'Минск' }),
		makeRow({ id: 2, name: 'Борис', city: 'Тула' })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' },
		{ type: 'text', field: 'city', title: 'Город' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>);

	expect(page.getByRole('navigation').query()).toBeNull();
	expect(page.getByRole('group', { name: 'Группировка' }).query()).toBeNull();
	expect(page.getByRole('button', { name: 'Имя', exact: true }).query()).toBeNull();

	await userEvent.click(cell(0, 'name'));
	expect(rowAt(0).hasAttribute('data-selected')).toBe(true);

	await page.getByRole('button', { name: 'Меню столбца: Имя' }).click();
	expect(page.getByRole('menuitem', { name: 'Столбцы', exact: true }).query()).not.toBeNull();
	expect(page.getByRole('menuitem', { name: 'Группировать по столбцу' }).query()).toBeNull();
	expect(page.getByRole('menuitem', { name: 'Сортировка по возрастанию' }).query()).toBeNull();
	await userEvent.keyboard('{Escape}');
});

test('GD-17: клик выделяет строку', async () => {
	const rows = [
		makeRow({ id: 1, name: 'Анна' }),
		makeRow({ id: 2, name: 'Борис' })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={200}/>);

	await userEvent.click(cell(0, 'name'));
	expect(rowAt(0).hasAttribute('data-selected')).toBe(true);
	expect(rowAt(0).getAttribute('aria-current')).toBe('true');

	await userEvent.click(cell(1, 'name'));
	expect([rowAt(0).hasAttribute('data-selected'), rowAt(1).hasAttribute('data-selected')]).toEqual([false, true]);
});

test('GD-17: massSelection включает флажки', async () => {
	const rows = [
		makeRow({ id: 1, name: 'Анна' }),
		makeRow({ id: 2, name: 'Борис' })
	];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' }
	];

	await render(<DataGrid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} massSelection height={200}/>);

	const checks = page.getByRole('checkbox', { name: 'Выбрать строку' });

	expect(checks.elements()).toHaveLength(2);
	await checks.nth(0).click();
	expect(rowAt(0).hasAttribute('data-selected')).toBe(true);
	await expect.element(checks.nth(0)).toBeChecked();

	await checks.nth(0).click();
	expect(rowAt(0).hasAttribute('data-selected')).toBe(false);
	await expect.element(checks.nth(0)).not.toBeChecked();
});

test('GD-17: keepSelection показывает «Выбрано: 1» после смены страницы', async () => {
	const allRows = Array.from({ length: 10 }, (_, index) => makeRow({
		id: index + 1,
		name: `Строка ${String(index + 1)}`,
		city: 'Минск'
	}));
	const columns: Array<DataColumn<Row>> = [
		{ type: 'id', field: 'id', title: 'Id' },
		{ type: 'text', field: 'name', title: 'Имя' }
	];

	function PagedSelection() {
		const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 5 });
		const visible = allRows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize);

		return (
			<DataGrid
				aria-label='Заказы'
				columns={columns}
				rows={visible}
				getRowKey={getRowKey}
				query={query}
				onQueryChange={setQuery}
				total={allRows.length}
				massSelection
				keepSelection
				height={250}
			/>
		);
	}

	await render(<PagedSelection/>);
	await page.getByRole('checkbox', { name: 'Выбрать строку' }).nth(0).click();
	const bar = page.getByRole('group', { name: 'Выбор строк' });

	expect(bar.element().textContent).toContain('Выбрано: 1');

	await userEvent.click(page.getByRole('button', { name: 'Страница 2', exact: true }));
	expect(lines()[0]?.textContent).toContain('Строка 6');
	expect(bar.element().textContent).toContain('Выбрано: 1');
});

test('GD-18: groupable false убирает полосу группировки и её пункт в меню', async () => {
	const rows = [makeRow({ id: 1, name: 'Анна', city: 'Минск' })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'city', title: 'Город' }
	];
	const query: GridQuery = { page: 1, pageSize: 20 };

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			query={query}
			onQueryChange={vi.fn()}
			total={1}
			groupable={false}
			height={200}
		/>
	);

	expect(page.getByRole('group', { name: 'Группировка' }).query()).toBeNull();

	await page.getByRole('button', { name: 'Меню столбца: Город' }).click();
	expect(page.getByRole('menuitem', { name: 'Группировать по столбцу' }).query()).toBeNull();
	expect(page.getByRole('menuitem', { name: 'Сортировка по возрастанию' }).query()).not.toBeNull();
	await userEvent.keyboard('{Escape}');
});

test('GD-18: manualGroups меняет группы только по кнопке «Применить»', async () => {
	const onQueryChange = vi.fn();
	const query: GridQuery = { page: 1, pageSize: 20 };

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={queryColumns}
			rows={queryRows}
			getRowKey={getRowKey}
			query={query}
			onQueryChange={onQueryChange}
			total={60}
			manualGroups
			height={200}
		/>
	);

	await page.getByRole('button', { name: 'Меню столбца: Город' }).click();
	await page.getByRole('menuitem', { name: 'Группировать по столбцу' }).click();
	expect(onQueryChange).not.toHaveBeenCalled();

	await page.getByRole('button', { name: 'Применить' }).click();
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({ ...query, groups: [{ columnId: 'city', direction: SortDirection.Asc }] });
});

test('GD-18: maxPageButtons задаёт, сколько номеров видно самое большее', async () => {
	const view = (total: number, maxPageButtons?: number) => (
		<DataGrid
			aria-label='Заказы'
			columns={queryColumns}
			rows={queryRows}
			getRowKey={getRowKey}
			query={{ page: 1, pageSize: 10 }}
			onQueryChange={vi.fn()}
			total={total}
			maxPageButtons={maxPageButtons}
			height={200}
		/>
	);
	const numbers = () => page.getByRole('button', { name: /^Страница \d+$/ }).elements().length;
	const screen = await render(view(200, 10));

	expect(numbers()).toBe(10);
	await screen.rerender(view(30, 10));
	expect(numbers()).toBe(3);
	await screen.rerender(view(200));
	expect(numbers()).toBe(3);
});

test('GD-18: pager false убирает подвал', async () => {
	const rows = [makeRow({ id: 1, name: 'Анна', city: 'Минск' })];
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' }
	];
	const query: GridQuery = { page: 1, pageSize: 20 };

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			query={query}
			onQueryChange={vi.fn()}
			total={100}
			pager={false}
			height={200}
		/>
	);

	expect(page.getByRole('navigation').query()).toBeNull();
	expect(page.getByRole('button', { name: 'Страница 2', exact: true }).query()).toBeNull();
	expect(table().tBodies.length).toBeGreaterThan(0);
});

test('GD-19: rowMenu открывает меню строки', async () => {
	const onSelect = vi.fn();
	const firstRow = makeRow({ id: 1, name: 'Анна' });
	const secondRow = makeRow({ id: 2, name: 'Борис' });
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' }
	];

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={[firstRow, secondRow]}
			getRowKey={getRowKey}
			height={200}
			rowMenu={(row) => (
				<Menu.Item
					onSelect={() => {
						onSelect(row);
					}}
				>
					Открыть {row.name}
				</Menu.Item>
			)}
		/>
	);

	await userEvent.click(cell(1, 'name'), { button: 'right' });
	await expect.element(page.getByRole('menuitem', { name: 'Открыть Борис' })).toBeVisible();
	await page.getByRole('menuitem', { name: 'Открыть Борис' }).click();
	expect(onSelect).toHaveBeenCalledExactlyOnceWith(secondRow);
});

test('GD-19: своя возможность получает двойной клик по строке', async () => {
	const onRowDoubleClick = vi.fn();
	const firstRow = makeRow({ id: 1, name: 'Анна' });
	const columns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Имя' }
	];

	await render(
		<DataGrid
			aria-label='Заказы'
			columns={columns}
			rows={[firstRow]}
			getRowKey={getRowKey}
			height={200}
			features={[{ onRowDoubleClick }]}
		/>
	);

	await userEvent.dblClick(cell(0, 'name'));
	expect(onRowDoubleClick).toHaveBeenCalledWith(
		firstRow,
		expect.objectContaining({ id: 'name' }),
		expect.anything(),
		expect.anything()
	);
});

test('GD-19: useGridCellEditing правит колонку number через features', async () => {
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => Promise.resolve());
	const rows = [makeRow({ id: 1, name: 'Анна', amount: 100 })];

	await render(<EditingExample initial={rows} onSave={onSave}/>);
	expect(cell(0, 'amount').textContent).toBe('100');

	await userEvent.click(cell(0, 'amount'));
	const input = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(input).toHaveFocus();
	await input.fill('42');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ amount: 42 });
	await expect.poll(() => cell(0, 'amount').textContent).toBe('42');
});

test('GD-19: перетаскивание строки подключается через features', async () => {
	await render(<DragExample/>);

	const source = cell(0, 'name');
	const start = centerOf(source);
	const target = rectOf(cell(2, 'name'));

	pointerAt(source, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', {
		clientX: target.left + target.width / 2,
		clientY: target.top + target.height * 0.75
	});
	await frames();
	pointerAt(window, 'pointerup');
	source.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();

	expect([cell(0, 'id').textContent, cell(1, 'id').textContent, cell(2, 'id').textContent]).toEqual(['2', '3', '1']);
});

test('GD-21: перерисовка страницы с теми же колонками и строками не вызывает cell', async () => {
	const drawn = vi.fn();
	const rows = Array.from({ length: 5 }, (_, index) => makeRow({
		id: index + 1,
		name: `Строка ${String(index + 1)}`
	}));
	const columns: Array<DataColumn<Row>> = [
		{ type: 'id', field: 'id', title: 'Id', width: 60 },
		{
			type: 'text',
			field: 'name',
			title: 'Имя',
			cell: (row) => {
				drawn(row.id);

				return row.name;
			}
		}
	];
	const view = (className: string) => (
		<DataGrid
			aria-label='Заказы'
			className={className}
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			height={250}
		/>
	);
	const screen = await render(view('one'));

	await frames();
	expect(drawn).toHaveBeenCalledTimes(rows.length);
	drawn.mockClear();

	await screen.rerender(view('two'));
	await frames();
	expect(drawn).not.toHaveBeenCalled();
});
