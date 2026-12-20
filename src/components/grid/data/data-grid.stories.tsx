import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { Button } from '#components/button';
import { pencilIcon, trashIcon } from '#icons';

import {
	type ColumnTypeDefaults,
	type DataColumn,
	DataGrid,
	type DataGridProps,
	type GridQuery,
	SortDirection
} from '../index';

interface Order {
	id: number;
	client: string;
	createdAt: string;
	sum: number;
	duration: number;
	paid: boolean;
	status: string;
	note: string;
}

const clients = ['Анна', 'Борис', 'Вера', 'Глеб', 'Дарья', 'Егор'];
const statuses = ['Новый', 'В работе', 'Готов'];
const statusColors: Record<string, string> = {
	'Новый': '#e0f2fe',
	'В работе': '#fef3c7',
	'Готов': '#dcfce7'
};

const createOrders = (count: number): Order[] => Array.from({ length: count }, (_, index) => ({
	id: 1000 + index,
	client: clients[index % clients.length] ?? '',
	createdAt: `2026-03-${String(1 + index % 28).padStart(2, '0')}T${String(9 + index % 9).padStart(2, '0')}:15:00`,
	sum: (index + 1) * 1234.5,
	duration: 15 + index * 7,
	paid: index % 3 !== 0,
	status: statuses[index % statuses.length] ?? '',
	note: index % 4 ? 'Коротко' : 'Позвонить клиенту\nУточнить адрес доставки'
}));

const orders = createOrders(60);
const orderTotals = { sum: orders.reduce((total, { sum }) => total + sum, 0) };

const loadPage = <T,>(
	rows: readonly T[],
	{ page, pageSize, sort, groups = [] }: GridQuery,
	getValue: (row: T, columnId: string) => string | number | boolean | null | undefined
) => {
	const keys = [...groups, ...sort ? [sort] : []];

	return [...rows]
		.sort((first, second) => {
			for (const { columnId, direction } of keys) {
				const left = String(getValue(first, columnId) ?? '');
				const right = String(getValue(second, columnId) ?? '');
				const result = left.localeCompare(right, 'ru', { numeric: true });

				if (result) {
					return direction === SortDirection.Asc ? result : -result;
				}
			}

			return 0;
		})
		.slice((page - 1) * pageSize, page * pageSize);
};

const orderColumns: Array<DataColumn<Order>> = [
	{ type: 'id', field: 'id', title: 'Id', href: ({ id }) => `https://example.com/orders/${String(id)}` },
	{ type: 'text', field: 'client', title: 'Клиент' },
	{ type: 'dateTime', field: 'createdAt', title: 'Создан' },
	{ type: 'number', field: 'sum', title: 'Сумма', decimals: 2, suffix: ' ₽', total: true },
	{ type: 'minutes', field: 'duration', title: 'Время' },
	{ type: 'yesNo', field: 'paid', title: 'Оплачен' },
	{ type: 'text', field: 'status', title: 'Статус', color: (_value, row) => statusColors[row.status] },
	{ type: 'multiline', field: 'note', title: 'Комментарий', width: 200 }
];

function OrdersExample() {
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20 });

	return (
		<div style={{ inlineSize: 1000, maxInlineSize: '100%' }}>
			<DataGrid
				aria-label='Заказы'
				columns={orderColumns}
				rows={loadPage(orders, query, (order, columnId) => order[columnId as keyof Order])}
				getRowKey={({ id }) => id}
				query={query}
				onQueryChange={setQuery}
				total={orders.length}
				totals={orderTotals}
				onRefresh={() => {
					setQuery((current) => ({ ...current }));
				}}
				height={420}
			/>
		</div>
	);
}

interface AnyRow {
	key: number;
	id: number | null;
	client: string | null;
	note: string | null;
	amount: number | null;
	duration: number | null;
	elapsed: number | null;
	day: string | null;
	createdAt: string | null;
	active: boolean | null;
	site: string | null;
	html: string | null;
	image: string | null;
}

const makeImage = (color: string) => `data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns='http://www.w3.org/2000/svg' width='48' height='32'><rect width='48' height='32' fill='${color}'/></svg>`
)}`;

const anyRows: AnyRow[] = [
	{
		key: 1,
		id: 101,
		client: 'Анна',
		note: 'Первая строка\nВторая строка',
		amount: 1234.5,
		duration: 75,
		elapsed: 3725,
		day: '2026-03-15',
		createdAt: '2026-03-15T09:30:00',
		active: true,
		site: 'example.com/orders/101',
		html: '<b>Важно</b><br>Вторая строка',
		image: makeImage('#f59e0b')
	},
	{
		key: 2,
		id: null,
		client: null,
		note: null,
		amount: null,
		duration: null,
		elapsed: null,
		day: null,
		createdAt: null,
		active: null,
		site: null,
		html: null,
		image: null
	},
	{
		key: 3,
		id: 103,
		client: 'Вера',
		note: 'Одна строка',
		amount: 0,
		duration: 0,
		elapsed: 0,
		day: '2026-01-01',
		createdAt: '2026-01-01T00:00:00',
		active: false,
		site: 'https://example.org',
		html: '<p>Первый</p><p>Второй</p>',
		image: makeImage('#60a5fa')
	},
	{
		key: 4,
		id: 104,
		client: 'Глеб',
		note: 'Коротко',
		amount: 987.25,
		duration: 45,
		elapsed: 65,
		day: '2025-12-31',
		createdAt: '2025-12-31T23:45:00',
		active: true,
		site: 'example.net/path',
		html: 'Просто текст',
		image: makeImage('#34d399')
	},
	{
		key: 5,
		id: 105,
		client: 'Дарья',
		note: 'Третья строка',
		amount: 2500,
		duration: 120,
		elapsed: 3661,
		day: '2026-06-01',
		createdAt: '2026-06-01T12:05:00',
		active: false,
		site: 'example.com/help',
		html: '<i>Курсив</i>',
		image: makeImage('#a78bfa')
	}
];

const anyColumns: Array<DataColumn<AnyRow>> = [
	{ type: 'id', field: 'id', title: 'Id' },
	{ type: 'text', field: 'client', title: 'Текст', width: 80 },
	{ type: 'multiline', field: 'note', title: 'Строки', width: 110 },
	{ type: 'number', field: 'amount', title: 'Число', decimals: 2, width: 80 },
	{ type: 'minutes', field: 'duration', title: 'Минуты', width: 85 },
	{ type: 'seconds', field: 'elapsed', title: 'Секунды', width: 90 },
	{ type: 'date', field: 'day', title: 'Дата', width: 95 },
	{ type: 'dateTime', field: 'createdAt', title: 'Дата и время', width: 130 },
	{ type: 'yesNo', field: 'active', title: 'Да/Нет', width: 75 },
	{ type: 'link', field: 'site', title: 'Ссылка', width: 110 },
	{ type: 'html', field: 'html', title: 'HTML', width: 90 },
	{ type: 'image', field: 'image', title: 'Картинка', width: 90 },
	{
		type: 'actions',
		id: 'actions',
		title: 'Действия',
		width: 90,
		cell: () => (
			<div style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
				<Button icon={pencilIcon} aria-label='Изменить'/>
				<Button icon={trashIcon} aria-label='Удалить'/>
			</div>
		)
	}
];

function ColumnTypesExample() {
	return (
		<div style={{ inlineSize: 1200, maxInlineSize: '100%' }}>
			<DataGrid
				aria-label='Типы колонок'
				columns={anyColumns}
				rows={anyRows}
				getRowKey={({ key }) => key}
				empty='—'
				height='content'
			/>
		</div>
	);
}

interface Product {
	id: number;
	title: string;
	price: number | null;
	discount: number | null;
	inStock: boolean | null;
	addedAt: string | null;
}

const shopEmpty = <span style={{ color: 'var(--autobus-color-error)' }}>✕</span>;
const shopTypeDefaults: ColumnTypeDefaults = {
	yesNo: {
		color: (value) => value === true ? '#90ee90' : value === false ? '#ffc0cb' : '#ffff00'
	},
	number: {
		decimals: 2
	}
};

/** Свой тип колонки: функция, которая возвращает описание. */
const money = (field: 'price' | 'discount', title: string): DataColumn<Product> => ({ type: 'number', field, title, suffix: ' ₽' });

const shopColumns: Array<DataColumn<Product>> = [
	{ type: 'id', field: 'id', title: 'Id' },
	{ type: 'text', field: 'title', title: 'Товар' },
	money('price', 'Цена'),
	money('discount', 'Скидка'),
	{ type: 'yesNo', field: 'inStock', title: 'В наличии' },
	{ type: 'date', field: 'addedAt', title: 'Добавлен' }
];

const products: Product[] = [
	{ id: 1, title: 'Кружка', price: 599, discount: 0, inStock: true, addedAt: '2026-01-10' },
	{ id: 2, title: 'Термос', price: 1299.5, discount: 100, inStock: false, addedAt: '2026-02-01' },
	{ id: 3, title: 'Плед', price: null, discount: null, inStock: null, addedAt: null },
	{ id: 4, title: 'Лампа', price: 2500, discount: 250.75, inStock: true, addedAt: '2026-03-12' }
];

/** Грид продукта: настроен один раз, страницы берут его вместо `DataGrid`. */
function ShopGrid<T, Q extends GridQuery = GridQuery>(props: DataGridProps<T, Q>) {
	return <DataGrid empty={shopEmpty} typeDefaults={shopTypeDefaults} {...props}/>;
}

function PresetExample() {
	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<ShopGrid aria-label='Товары' columns={shopColumns} rows={products} getRowKey={({ id }) => id} height='content'/>
		</div>
	);
}

interface SelectionRow {
	id: number;
	client: string;
	city: string;
	sum: number;
}

const cities = ['Казань', 'Минск', 'Тула'];
const selectionRows: SelectionRow[] = Array.from({ length: 24 }, (_, index): SelectionRow => ({
	id: 3000 + index,
	client: clients[index % clients.length] ?? '',
	city: cities[index % cities.length] ?? '',
	sum: (index + 1) * 500
}));

const selectionColumns: Array<DataColumn<SelectionRow>> = [
	{ type: 'id', field: 'id', title: 'Id' },
	{ type: 'text', field: 'client', title: 'Клиент' },
	{ type: 'text', field: 'city', title: 'Город' },
	{ type: 'number', field: 'sum', title: 'Сумма', decimals: 2, suffix: ' ₽' }
];

function MassSelectionExample() {
	const [query, setQuery] = useState<GridQuery>({
		page: 1,
		pageSize: 10,
		groups: [{ columnId: 'city', direction: SortDirection.Asc }]
	});

	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<DataGrid
				aria-label='Выбор строк'
				columns={selectionColumns}
				rows={loadPage(selectionRows, query, (row, columnId) => row[columnId as keyof SelectionRow])}
				getRowKey={({ id }) => id}
				query={query}
				onQueryChange={setQuery}
				total={selectionRows.length}
				massSelection
				keepSelection
				height={420}
			/>
		</div>
	);
}

interface PlainRow {
	id: number;
	client: string;
	sum: number;
	paid: boolean;
}

const plainRows: PlainRow[] = Array.from({ length: 8 }, (_, index): PlainRow => ({
	id: 2000 + index,
	client: clients[index % clients.length] ?? '',
	sum: (index + 1) * 750,
	paid: index % 2 === 0
}));

const plainColumns: Array<DataColumn<PlainRow>> = [
	{ type: 'id', field: 'id', title: 'Id' },
	{ type: 'text', field: 'client', title: 'Клиент' },
	{ type: 'number', field: 'sum', title: 'Сумма', decimals: 2, suffix: ' ₽' },
	{ type: 'yesNo', field: 'paid', title: 'Оплачен' }
];

function PlainExample() {
	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<DataGrid
				aria-label='Простая таблица'
				columns={plainColumns}
				rows={plainRows}
				getRowKey={({ id }) => id}
				height='content'
			/>
		</div>
	);
}

const meta = { component: OrdersExample } satisfies Meta<typeof OrdersExample>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Обычная страница заказов с сортировкой, страницами, итогами и цветом статуса. */
export const Orders: Story = {};

/** Все типы колонок и кнопки действий, во второй строке пустые значения. */
export const ColumnTypes: Story = {
	render: () => <ColumnTypesExample/>
};

/** Пресет продукта настраивает пустое значение, цвета и формат денег один раз. */
export const Preset: Story = {
	render: () => <PresetExample/>
};

/** Массовый выбор с запоминанием между страницами и группировкой по городу. */
export const MassSelection: Story = {
	parameters: { screenshot: { play: true } },
	render: () => <MassSelectionExample/>,
	play: async ({ canvas, userEvent }) => {
		const checkboxes = canvas.getAllByRole('checkbox', { name: 'Выбрать строку' });

		for (const checkbox of checkboxes.slice(0, 2)) {
			await userEvent.click(checkbox);
		}
	}
};

/** Простая таблица без запроса и подвала. */
export const Plain: Story = {
	render: () => <PlainExample/>
};
