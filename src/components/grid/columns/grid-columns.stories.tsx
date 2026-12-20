import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Grid, type GridColumn, type GridColumnsOptions, useGridColumns } from '../index';

interface Order {
	id: number;
	client: string;
	phone: string;
	city: string;
	sum: number;
	paid: number;
	note: string;
}

const clients = ['Анна', 'Борис', 'Вера', 'Глеб'];
const rows: Order[] = Array.from({ length: 20 }, (_, index) => ({
	id: 1000 + index,
	client: clients[index % clients.length] ?? '',
	phone: '+79123456789',
	city: index % 2 ? 'Минск' : 'Казань',
	sum: index * 1234.5,
	paid: index * 1000,
	note: index % 4 ? 'Коротко' : 'Длинный комментарий, который не помещается в одну строку'
}));

const money = new Intl.NumberFormat('ru', { minimumFractionDigits: 2 });

const columns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', width: 65, cell: ({ id }) => id, footer: 'Итого' },
	{ id: 'client', title: 'Имя', width: 120, group: 'Клиент', cell: ({ client }) => client },
	{ id: 'phone', title: 'Телефон', width: 130, group: 'Клиент', cell: ({ phone }) => phone },
	{ id: 'city', title: 'Город', cell: ({ city }) => city },
	{ id: 'sum', title: 'Сумма', group: 'Деньги', cell: ({ sum }) => money.format(sum), footer: '234 555,00' },
	{ id: 'paid', title: 'Оплачено', group: 'Деньги', cell: ({ paid }) => money.format(paid), footer: '190 000,00' },
	{ id: 'note', title: 'Комментарий', width: 250, cell: ({ note }) => note }
];

const plainColumns = columns.map((column) => ({ ...column, group: undefined }));

interface ExampleProps extends GridColumnsOptions {
	/** Общие заголовки «Клиент» и «Деньги». */
	isGrouped?: boolean;
}

function Example({ isGrouped, ...options }: ExampleProps) {
	const gridColumns = useGridColumns<Order>(options);

	return (
		<div style={{ inlineSize: 700, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={isGrouped ? columns : plainColumns}
				rows={rows}
				getRowKey={({ id }) => id}
				features={[gridColumns]}
				height={320}
			/>
		</div>
	);
}

const meta = { component: Example } satisfies Meta<ExampleProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Края колонок в шапке тянутся мышью, двойной клик возвращает ширину. */
export const Resizable: Story = {};

/** Закреплённые колонки стоят слева, остальные уезжают под них. */
export const Pinned: Story = {
	args: { defaultState: { pinned: { id: true, client: true } } },
	play: async ({ canvas }) => {
		const scroller = canvas.getByRole('table').parentElement;

		scroller?.scrollTo({ left: 100 });
		await expect(scroller?.scrollLeft).toBe(100);
	}
};

/** Порядок и видимость: телефона нет, город стоит первым. */
export const Arranged: Story = {
	args: { defaultState: { order: ['city', 'id', 'client', 'sum', 'paid', 'note'], visible: { phone: false } } }
};

/** Соседние колонки с одинаковым `group` стоят под общим заголовком. */
export const GroupedHeader: Story = {
	args: { isGrouped: true, defaultState: { pinned: { id: true } } }
};
