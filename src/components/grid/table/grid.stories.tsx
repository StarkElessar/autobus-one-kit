import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps, ComponentType } from 'react';
import { expect } from 'storybook/test';

import { Grid, type GridColumn } from '../index';

interface Order {
	id: number;
	client: string;
	city: string;
	sum: number;
	note: string;
}

type StoryProps = ComponentProps<typeof Grid<Order>>;

const clients = ['Анна', 'Борис', 'Вера', 'Глеб', 'Дарья', 'Егор'];
const cities = ['Минск', 'Казань', 'Тула'];

const createOrders = (count: number): Order[] => Array.from({ length: count }, (_, index) => ({
	id: 1000 + index,
	client: clients[index % clients.length] ?? '',
	city: cities[index % cities.length] ?? '',
	sum: index * 1234.5,
	note: index % 4 ? 'Коротко' : 'Длинный комментарий, который не помещается в одну строку и переносится'
}));

const money = new Intl.NumberFormat('ru', { minimumFractionDigits: 2 });
const orders = createOrders(40);

const columns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', width: 65, cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', width: 150, cell: ({ client }) => client },
	{ id: 'city', title: 'Город', cell: ({ city }) => city },
	{ id: 'sum', title: 'Сумма', cell: ({ sum }) => money.format(sum) },
	{ id: 'note', title: 'Комментарий', width: 250, cell: ({ note }) => note }
];

const columnsWithTotals = columns.map((column) => column.id === 'sum'
	? { ...column, footer: money.format(orders.reduce((total, { sum }) => total + sum, 0)) }
	: column);

const manyOrders = createOrders(100_000);

function ManyOrders(props: StoryProps) {
	return <Grid {...props} rows={manyOrders}/>;
}

const meta = {
	component: Grid as ComponentType<StoryProps>,
	args: {
		'aria-label': 'Заказы',
		columns,
		rows: orders,
		getRowKey: ({ id }) => id,
		height: 320
	},
	decorators: (renderStory) => <div style={{ inlineSize: 800, maxInlineSize: '100%' }}>{renderStory()}</div>
} satisfies Meta<StoryProps>;

export default meta;

type Story = StoryObj<StoryProps>;

export const Default: Story = {};

/** Итоги стоят у нижнего края, даже если строк мало. */
export const Totals: Story = {
	args: { columns: columnsWithTotals, rows: orders.slice(0, 3) }
};

/** В разметке только видимые строки, остальные появляются при прокрутке. */
export const ManyRows: Story = {
	// не в args: их Storybook разбирает целиком и на таком объёме зависает
	render: (args) => <ManyOrders {...args}/>,
	play: async ({ canvas }) => {
		await expect(canvas.getAllByRole('row').length).toBeLessThan(40);
		await expect(canvas.getByRole('table')).toHaveAttribute('aria-rowcount', '100001');
	}
};

/** `height='fill'` занимает остаток высоты в flex-колонке. */
export const Fill: Story = {
	args: { height: 'fill', columns: columnsWithTotals },
	decorators: (renderStory) => (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8, blockSize: 400 }}>
			<div>Фильтр</div>
			{renderStory()}
		</div>
	)
};

/** Высота по строкам, но не выше `maxHeight`. */
export const ContentHeight: Story = {
	args: { height: 'content', maxHeight: 320, rows: orders.slice(0, 3) }
};

/** Прежние строки остаются под слоем. */
export const Loading: Story = {
	args: { loading: true }
};

/** Тонкая полоска вместо слоя: строки видны, их можно прокручивать и нажимать. */
export const LoadingBar: Story = {
	args: { loading: true, loadingView: 'bar' }
};

/** Без строк грид схлопывается. Пустое тело оставляет `keepEmptyBody`, у `height='fill'` оно есть сразу. */
export const Empty: Story = {
	args: { rows: [] }
};
