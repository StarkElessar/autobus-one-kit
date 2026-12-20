import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import {
	Grid,
	type GridColumn,
	type GridQuery,
	SortDirection,
	useGridColumnMenu,
	useGridColumns,
	useGridGrouping,
	useGridSorting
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

const rows = Array.from({ length: 20 }, (_, index): Order => ({
	id: 1000 + index,
	client: clients[index % clients.length] ?? '',
	city: cities[index % cities.length] ?? '',
	sum: index * 1234.5,
	note: index % 4 ? 'Коротко' : 'Длинный комментарий, который не помещается в одну строку и переносится'
}));

const columns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', width: 65, cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', cell: ({ client }) => client, groupValue: ({ client }) => client },
	{ id: 'city', title: 'Город', cell: ({ city }) => city, groupValue: ({ city }) => city },
	{ id: 'sum', title: 'Сумма', cell: ({ sum }) => money.format(sum) },
	{ id: 'note', title: 'Комментарий', width: 250, sortable: false, cell: ({ note }) => note }
];

function Example() {
	const [query, setQuery] = useState<GridQuery>({
		page: 1,
		pageSize: 20,
		sort: { columnId: 'client', direction: SortDirection.Asc }
	});
	const gridColumns = useGridColumns<Order>();
	const sorting = useGridSorting<Order>({ query, onQueryChange: setQuery });
	const grouping = useGridGrouping<Order>({ query, onQueryChange: setQuery });
	const menu = useGridColumnMenu([sorting, grouping, gridColumns]);

	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={columns}
				rows={rows}
				getRowKey={({ id }) => id}
				features={[gridColumns, sorting, grouping, menu]}
				height={420}
			/>
		</div>
	);
}

const meta = { component: Example } satisfies Meta<typeof Example>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Порядок строк меняет сервер, поэтому в этом примере сортировка видна только в шапке. */
export const ColumnMenu: Story = {};

/** Сортировка, группировка, набор столбцов и место столбца. */
export const Opened: Story = {
	parameters: { screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Меню столбца: Клиент' }));
		await userEvent.click(await canvas.findByRole('menuitem', { name: 'Столбцы' }));
		await canvas.findByRole('menuitemcheckbox', { name: 'Город' });
	}
};
