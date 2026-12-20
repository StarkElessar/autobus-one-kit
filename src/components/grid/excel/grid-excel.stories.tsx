import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { Button } from '#components/button';

import {
	type DataColumn,
	DataGrid,
	type GridColumnsState,
	type GridQuery,
	SortDirection,
	useGridExcel
} from '../index';

interface Order {
	id: number;
	client: string;
	createdAt: string;
	sum: number;
	duration: number;
	paid: boolean;
	status: string;
	site: string;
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
	site: `example.com/orders/${String(1000 + index)}`,
	note: index % 4 ? 'Коротко' : 'Позвонить клиенту\nУточнить адрес доставки'
}));

const orders = createOrders(60);
const orderTotals = { sum: orders.reduce((total, { sum }) => total + sum, 0) };

const loadPage = (rows: readonly Order[], { page, pageSize, sort, groups = [] }: GridQuery) => {
	const keys = [...groups, ...sort ? [sort] : []];

	return [...rows]
		.sort((first, second) => {
			for (const { columnId, direction } of keys) {
				const left = String(first[columnId as keyof Order]);
				const right = String(second[columnId as keyof Order]);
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
	{ type: 'text', field: 'status', title: 'Статус', color: (_value, current) => statusColors[current.status] },
	{ type: 'link', field: 'site', title: 'Ссылка', text: 'Открыть' },
	{ type: 'multiline', field: 'note', title: 'Комментарий', width: 200 }
];

const ownRowsColumns: Array<DataColumn<Order>> = [
	...orderColumns.slice(0, -1),
	{ type: 'multiline', field: 'note', title: 'Комментарий', width: 200, excel: false }
];

function DefaultExample() {
	const [query, setQuery] = useState<GridQuery>({
		page: 1,
		pageSize: 20,
		groups: [{ columnId: 'client', direction: SortDirection.Asc }]
	});
	const [columnsState, setColumnsState] = useState<GridColumnsState>({
		pinned: { id: true },
		widths: { client: 140 }
	});
	const { saving, save } = useGridExcel<Order>({
		fileName: 'Заказы',
		columns: orderColumns,
		columnsState,
		groups: query.groups,
		loadRows: () => loadPage(orders, { ...query, page: 1, pageSize: orders.length })
	});

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8, inlineSize: 1000, maxInlineSize: '100%' }}>
			<div>
				<Button onClick={save} disabled={saving} aria-busy={saving}>Выгрузить в Excel</Button>
			</div>
			<DataGrid
				aria-label='Заказы'
				columns={orderColumns}
				rows={loadPage(orders, query)}
				getRowKey={({ id }) => id}
				query={query}
				onQueryChange={setQuery}
				total={orders.length}
				totals={orderTotals}
				columnsState={columnsState}
				onColumnsStateChange={setColumnsState}
				height={420}
			/>
		</div>
	);
}

function WithOwnRowsExample() {
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20 });
	const [columnsState, setColumnsState] = useState<GridColumnsState>({
		pinned: { id: true },
		widths: { client: 140 }
	});
	const { saving, save } = useGridExcel<Order>({
		fileName: 'Заказы с остатками',
		columns: ownRowsColumns,
		columnsState,
		groups: query.groups,
		loadRows: () => loadPage(orders, { ...query, page: 1, pageSize: orders.length }),
		edit: (file) => {
			file.rows.unshift({ bold: true, cells: { id: 'Остаток на начало' } });
			file.rows.push({ bold: true, cells: { id: 'Остаток на конец' } });
		}
	});

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8, inlineSize: 1000, maxInlineSize: '100%' }}>
			<div>
				<Button onClick={save} disabled={saving} aria-busy={saving}>Выгрузить в Excel</Button>
			</div>
			<DataGrid
				aria-label='Заказы с остатками'
				columns={ownRowsColumns}
				rows={loadPage(orders, query)}
				getRowKey={({ id }) => id}
				query={query}
				onQueryChange={setQuery}
				total={orders.length}
				totals={orderTotals}
				columnsState={columnsState}
				onColumnsStateChange={setColumnsState}
				height={420}
			/>
		</div>
	);
}

const meta = { component: DefaultExample } satisfies Meta<typeof DefaultExample>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Выгрузка всех строк заказов с группами, ссылками, цветом статуса и итогами. */
export const Default: Story = {
	parameters: {
		docs: {
			description: {
				story: 'Страница заказов с закреплённой колонкой, группировкой по клиенту, цветом статуса, ссылками и итогами.'
			}
		}
	},
	render: () => <DefaultExample/>
};

/** Правка модели добавляет свои строки до и после таблицы, колонка с excel: false в файл не попадает. */
export const WithOwnRows: Story = {
	parameters: {
		docs: {
			description: {
				story: 'Правка модели добавляет остатки на начало и конец таблицы, колонка с excel: false остаётся только на экране.'
			}
		}
	},
	render: () => <WithOwnRowsExample/>
};
