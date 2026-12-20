import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent } from 'storybook/test';

import {
	Grid,
	type GridColumn,
	GridPager,
	type GridPagerProps,
	type GridQuery,
	SortDirection,
	useGridColumns,
	useGridSorting
} from '../index';

interface Order {
	id: number;
	client: string;
	sum: number;
}

const clients = ['Анна', 'Борис', 'Вера', 'Глеб', 'Дарья', 'Егор'];
const money = new Intl.NumberFormat('ru', { minimumFractionDigits: 2 });

const columns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', width: 65, cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', cell: ({ client }) => client },
	{ id: 'sum', title: 'Сумма', cell: ({ sum }) => money.format(sum), footer: '2 185 065,00' },
	{ id: 'note', title: 'Без сортировки', sortable: false, cell: () => 'Коротко' }
];

/** Вместо сервера: сортирует и отдаёт одну страницу. */
const load = (total: number, { page, pageSize, sort }: GridQuery) => {
	const orders = Array.from({ length: total }, (_, index): Order => ({
		id: 1000 + index,
		client: clients[index % clients.length] ?? '',
		sum: index * 1234.5
	}));

	if (sort) {
		const sign = sort.direction === SortDirection.Asc ? 1 : -1;
		const getValue = (order: Order) => order[sort.columnId as keyof Order];

		orders.sort((first, second) => sign * String(getValue(first)).localeCompare(String(getValue(second)), 'ru', { numeric: true }));
	}

	return orders.slice((page - 1) * pageSize, page * pageSize);
};

interface ExampleProps extends Pick<GridPagerProps, 'maxPageButtons'> {
	total: number;
	initialQuery?: Partial<GridQuery>;
	width?: number;
	pinned?: Record<string, boolean>;
}

function Example({
	total,
	initialQuery,
	width = 900,
	pinned,
	maxPageButtons
}: ExampleProps) {
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20, ...initialQuery });
	const gridColumns = useGridColumns<Order>({ defaultState: { pinned } });
	const sorting = useGridSorting<Order>({ query, onQueryChange: setQuery });

	return (
		<div style={{ inlineSize: width, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={columns}
				rows={load(total, query)}
				getRowKey={({ id }) => id}
				features={[gridColumns, sorting]}
				height={320}
				scrollKey={JSON.stringify(query)}
				bottom={(
					<GridPager
						query={query}
						onQueryChange={setQuery}
						total={total}
						maxPageButtons={maxPageButtons}
						onRefresh={() => undefined}
					/>
				)}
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

/** Клик по шапке сортирует, страница приложения хранит всё в одном `query`. */
export const Sorted: Story = {
	args: { initialQuery: { sort: { columnId: 'client', direction: 'asc' } } },
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Страница 2' }));
		await expect(canvas.getByText('Отображены записи 21 - 40 из 60')).toBeVisible();
	}
};

/** Страниц много, видно три: текущая и соседние. */
export const ManyPages: Story = {
	args: { total: 5000, initialQuery: { page: 15 } }
};

/** Наибольшее число номеров задаёт страница приложения. */
export const MorePageButtons: Story = {
	args: { total: 5000, maxPageButtons: 10, initialQuery: { page: 15 } }
};

/** Не помещается в одну строку. */
export const Narrow: Story = {
	args: { width: 360 }
};

export const NoRecords: Story = {
	args: { total: 0 }
};

/** Три слоя вместе: колонку можно растянуть, отсортировать, а закреплённая стоит слева. */
export const WithColumns: Story = {
	args: { total: 100_000, width: 700, pinned: { id: true }, initialQuery: { pageSize: 1000 } }
};
