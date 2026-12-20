import type { Meta, StoryObj } from '@storybook/react-vite';
import { useCallback, useState } from 'react';

import { Menu } from '#components/menu';

import {
	Grid,
	type GridColumn,
	type GridGroup,
	GridPager,
	type GridQuery,
	type GridSort,
	type RowKey,
	SortDirection,
	useGridColumns,
	useGridGrouping,
	useGridRowDrag,
	useGridRowMenu,
	useGridSelection
} from '../index';

interface Order {
	id: number;
	client: string;
	city: string;
	sum: number;
	note: string;
}

const clients = ['Анна', 'Борис', 'Вера', 'Глеб'];
const cities = ['Казань', 'Минск', 'Тула'];
const money = new Intl.NumberFormat('ru', { minimumFractionDigits: 2 });

const columns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', width: 65, cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', cell: ({ client }) => client, groupValue: ({ client }) => client },
	{ id: 'city', title: 'Город', cell: ({ city }) => city, groupValue: ({ city }) => city },
	{ id: 'sum', title: 'Сумма', cell: ({ sum }) => money.format(sum), total: (sum) => money.format(sum) },
	{ id: 'note', title: 'Комментарий', width: 250, sortable: false, cell: ({ note }) => note }
];

const createOrders = (total: number) => Array.from({ length: total }, (_, index): Order => ({
	id: 1000 + index,
	client: clients[index % clients.length] ?? '',
	city: cities[index % cities.length] ?? '',
	sum: index * 1234.5,
	note: index % 4 ? 'Коротко' : 'Длинный комментарий, который не помещается в одну строку и переносится'
}));

const getOrderKey = ({ id }: Order) => id;
const getSum = (orders: readonly Order[]) => orders.reduce((total, { sum }) => total + sum, 0);

/** Вместо сервера: порядок по группам и одна страница. */
const load = (orders: readonly Order[], { page, pageSize, groups = [] }: GridQuery) => [...orders]
	.sort((first, second) => {
		for (const { columnId, direction } of groups) {
			const [left, right] = [first, second].map((order) => String(order[columnId as keyof Order]));
			const result = (left ?? '').localeCompare(right ?? '', 'ru', { numeric: true });

			if (result) {
				return direction === SortDirection.Asc ? result : -result;
			}
		}

		return 0;
	})
	.slice((page - 1) * pageSize, page * pageSize);

interface ExampleProps {
	initialSelected?: readonly RowKey[];
	multiple?: boolean;
	keep?: boolean;
	initialQuery?: Partial<GridQuery>;
	pinned?: Record<string, boolean>;
}

function Example({
	initialSelected = [],
	multiple = false,
	keep = false,
	initialQuery,
	pinned
}: ExampleProps) {
	const [orders] = useState(() => createOrders(30));
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20, ...initialQuery });
	const [selectedKeys, setSelectedKeys] = useState<readonly RowKey[]>(initialSelected);
	const gridColumns = useGridColumns<Order>({ defaultState: { pinned } });
	const grouping = useGridGrouping<Order>({
		query,
		onQueryChange: setQuery,
		getGroupInfo: useCallback(({ column, values, level }: GridGroup<Order>) => {
			if (level > 0) {
				return undefined;
			}

			const own = orders.filter((order) => order[column.id as keyof Order] === values[0]);

			return { count: own.length, totals: { sum: getSum(own) } };
		}, [orders])
	});
	const selection = useGridSelection<Order>({
		getRowKey: getOrderKey,
		selectedKeys,
		onSelectedKeysChange: setSelectedKeys,
		multiple,
		keep
	});

	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={columns}
				rows={load(orders, query)}
				getRowKey={getOrderKey}
				features={initialQuery?.groups ? [gridColumns, grouping, selection] : [gridColumns, selection]}
				height={420}
				scrollKey={JSON.stringify(query)}
				bottom={<GridPager query={query} onQueryChange={setQuery} total={orders.length}/>}
			/>
		</div>
	);
}

const meta = {
	component: Example,
	args: { multiple: false, keep: false }
} satisfies Meta<ExampleProps>;

export default meta;

type Story = StoryObj<typeof meta>;

const byCity: GridSort = { columnId: 'city', direction: SortDirection.Asc };

/** Клик выделяет одну строку. */
export const Single: Story = {
	args: { initialSelected: [1000] }
};

/** Можно отметить несколько строк, две уже отмечены. */
export const Multiple: Story = {
	args: { multiple: true, initialSelected: [1000, 1001] }
};

/** Отмеченное помнится между страницами, строки отмечены с разных страниц. */
export const KeepSelection: Story = {
	args: {
		multiple: true,
		keep: true,
		initialSelected: [1000, 1010],
		initialQuery: { pageSize: 10 }
	}
};

/** Много строк, группировка и закреплённая колонка. */
export const WithGroups: Story = {
	args: {
		multiple: true,
		pinned: { id: true },
		initialSelected: [1000],
		initialQuery: { groups: [byCity] }
	}
};

function RowMenuExample() {
	const [orders, setOrders] = useState(() => createOrders(30));
	const [opened, setOpened] = useState<number | null>(null);
	const selection = useGridSelection<Order>({ getRowKey: getOrderKey });
	const rowMenu = useGridRowMenu<Order>({
		getRowKey: getOrderKey,
		items: (row) => (
			<>
				<Menu.Item>Открыть</Menu.Item>
				<Menu.Item>Копировать номер</Menu.Item>
				<Menu.Separator/>
				<Menu.Item
					onSelect={() => {
						setOrders((previous) => previous.filter(({ id }) => id !== row.id));
					}}
				>
					Удалить
				</Menu.Item>
			</>
		),
		'aria-label': 'Заказ'
	});

	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={columns}
				rows={orders}
				getRowKey={getOrderKey}
				features={[
					selection,
					rowMenu,
					{
						onRowDoubleClick: (row) => {
							setOpened(row.id);
						}
					}
				]}
				height={420}
			/>
			{opened !== null && <p>Открыли заказ {opened}</p>}
		</div>
	);
}

/** Меню строки по правой кнопке: удаление убирает заказ из списка. */
export const RowMenu: Story = {
	render: () => <RowMenuExample/>
};

function ReorderExample() {
	const [orders, setOrders] = useState(() => createOrders(12));
	const drag = useGridRowDrag<Order>({
		rows: orders,
		getRowKey: getOrderKey,
		onReorder: (next) => {
			setOrders([...next]);
		}
	});

	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={columns}
				rows={orders}
				getRowKey={getOrderKey}
				features={[drag]}
				height={420}
			/>
		</div>
	);
}

/** Порядок строк меняется перетаскиванием мышью. */
export const Reorder: Story = {
	render: () => <ReorderExample/>
};
