import type { Meta, StoryObj } from '@storybook/react-vite';
import { useCallback, useState } from 'react';

import {
	Grid,
	type GridColumn,
	type GridGroup,
	GridPager,
	type GridQuery,
	SortDirection,
	useGridColumns,
	useGridGrouping,
	useGridSorting,
	useGridTotals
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

const getSum = (orders: readonly Order[]) => orders.reduce((total, { sum }) => total + sum, 0);

/** Вместо сервера: порядок сначала по группам, потом по сортировке, и одна страница. */
const load = (orders: readonly Order[], { page, pageSize, sort, groups = [] }: GridQuery) => [...orders]
	.sort((first, second) => {
		for (const { columnId, direction } of [...groups, ...sort ? [sort] : []]) {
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
	total: number;
	initialQuery?: Partial<GridQuery>;
	manual?: boolean;
	width?: number;
	pinned?: Record<string, boolean>;
}

function Example({
	total,
	initialQuery,
	manual,
	width = 900,
	pinned
}: ExampleProps) {
	const [orders] = useState(() => createOrders(total));
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20, ...initialQuery });
	const gridColumns = useGridColumns<Order>({ defaultState: { pinned } });
	const sorting = useGridSorting<Order>({ query, onQueryChange: setQuery });
	const grouping = useGridGrouping<Order>({
		query,
		onQueryChange: setQuery,
		getGroupInfo: useCallback(({ column, values, level }: GridGroup<Order>) => {
			// у вложенных групп число строк и итог посчитал бы сервер, здесь хватит верхних
			if (level > 0) {
				return undefined;
			}

			const own = orders.filter((order) => order[column.id as keyof Order] === values[0]);

			return { count: own.length, totals: { sum: getSum(own) } };
		}, [orders]),
		manual
	});
	const totals = useGridTotals<Order>({ sum: getSum(orders) });

	return (
		<div style={{ inlineSize: width, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={columns}
				rows={load(orders, query)}
				getRowKey={({ id }) => id}
				features={[gridColumns, sorting, grouping, totals]}
				height={420}
				scrollKey={JSON.stringify(query)}
				bottom={<GridPager query={query} onQueryChange={setQuery} total={total}/>}
			/>
		</div>
	);
}

const meta = {
	component: Example,
	args: { total: 60 }
} satisfies Meta<ExampleProps>;

export default meta;

type Story = StoryObj<typeof meta>;

const byCity = { columnId: 'city', direction: SortDirection.Asc };
const byClient = { columnId: 'client', direction: SortDirection.Asc };

/** Название колонки можно перетащить на полосу сверху. */
export const NoGroups: Story = {};

/** Число строк и итог группы даёт страница приложения. */
export const Grouped: Story = {
	args: { initialQuery: { groups: [byCity] } }
};

/** Две группировки, одна внутри другой. */
export const Nested: Story = {
	args: { initialQuery: { groups: [byCity, byClient] } }
};

/** Изменения в полосе ждут кнопки «Применить». */
export const Manual: Story = {
	args: { manual: true, initialQuery: { groups: [byCity] } }
};

/** Отступы и закреплённая колонка стоят на месте, заголовок группы виден всегда. */
export const Pinned: Story = {
	args: { width: 500, pinned: { id: true }, initialQuery: { groups: [byCity, byClient] } }
};

/** Тысяча строк на странице: в разметке только видимые. */
export const ManyRows: Story = {
	args: { total: 10_000, initialQuery: { pageSize: 1000, groups: [byCity, byClient] } }
};
