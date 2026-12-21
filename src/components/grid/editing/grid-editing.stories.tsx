import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { Button } from '#components/button';
import { Checkbox } from '#components/checkbox';
import { DatePicker } from '#components/date-picker';
import { DropDownList } from '#components/drop-down-list';
import { FormError, FormField } from '#components/form';
import { Input } from '#components/input';
import { KitProvider } from '#components/kit-provider';
import { NumericInput } from '#components/numeric-input';
import { TextArea } from '#components/text-area';

import {
	Grid,
	type GridColumn,
	GridRowWindow,
	type RowChange,
	useGridCellEditing,
	useGridRowForm
} from '../index';

interface Order {
	id: number;
	client: string;
	city: string;
	sum: number;
}

interface OrderValues {
	id: number;
	client: string;
	city: string;
	sum: number | null;
	comment: string;
}

interface CellRow {
	id: number;
	name: string;
	sum: number;
	date: Date | null;
	status: string;
	done: boolean;
	note: string;
}

const cities = [
	{ id: 'Минск', text: 'Минск' },
	{ id: 'Казань', text: 'Казань' },
	{ id: 'Тула', text: 'Тула' }
];

const statuses = [
	{ id: 'new', text: 'Новый' },
	{ id: 'work', text: 'В работе' },
	{ id: 'done', text: 'Готов' }
];

const money = new Intl.NumberFormat('ru', { minimumFractionDigits: 2 });

const delay = (milliseconds: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, milliseconds);
});

const showDate = (date: Date | null) => {
	if (!date) {
		return '';
	}

	const day = String(date.getDate()).padStart(2, '0');
	const month = String(date.getMonth() + 1).padStart(2, '0');

	return `${day}.${month}.${String(date.getFullYear())}`;
};

const statusText = (id: string) => statuses.find((status) => status.id === id)?.text ?? id;

const createOrders = (): Order[] => [
	{ id: 1001, client: 'Анна', city: 'Минск', sum: 1200 },
	{ id: 1002, client: 'Борис', city: 'Казань', sum: 3400 },
	{ id: 1003, client: 'Вера', city: 'Тула', sum: 560 }
];

const createCellRows = (): CellRow[] => Array.from({ length: 5 }, (_, index): CellRow => ({
	id: index + 1,
	name: `Строка ${String(index + 1)}`,
	sum: (index + 1) * 125.5,
	date: new Date(2026, 11, 18 + index % 5),
	status: statuses[index % statuses.length]?.id ?? 'new',
	done: index % 3 === 0,
	note: index % 2 ? 'Коротко' : 'Длинный комментарий, который не помещается в строку'
}));

const orderColumns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', width: 70, cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', width: 180, cell: ({ client }) => client },
	{ id: 'city', title: 'Город', width: 150, cell: ({ city }) => city },
	{ id: 'sum', title: 'Сумма', width: 150, cell: ({ sum }) => money.format(sum) }
];

const cellColumns: Array<GridColumn<CellRow>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{
		id: 'name',
		title: 'Имя',
		width: 150,
		cell: ({ name }) => name,
		edit: ({ row, change }) => (
			<Input
				aria-label='Имя'
				value={row.name}
				onValueChange={(name) => {
					change({ name });
				}}
			/>
		)
	},
	{
		id: 'sum',
		title: 'Сумма',
		width: 130,
		cell: ({ sum }) => money.format(sum),
		edit: ({ row, change }) => (
			<NumericInput
				aria-label='Сумма'
				decimals={2}
				value={row.sum}
				onValueChange={(sum) => {
					change({ sum: sum ?? 0 });
				}}
			/>
		)
	},
	{
		id: 'date',
		title: 'Дата',
		width: 150,
		cell: ({ date }) => showDate(date),
		edit: ({ row, change }) => (
			<DatePicker
				aria-label='Дата'
				value={row.date}
				onValueChange={(date) => {
					change({ date });
				}}
			/>
		)
	},
	{
		id: 'status',
		title: 'Статус',
		width: 140,
		cell: ({ status }) => statusText(status),
		edit: ({ row, change }) => (
			<DropDownList
				aria-label='Статус'
				items={statuses}
				value={row.status}
				onValueChange={(status) => {
					change({ status });
				}}
			/>
		)
	},
	{
		id: 'done',
		title: 'Готово',
		width: 90,
		cell: ({ done }) => done ? 'Да' : 'Нет',
		edit: ({ row, change }) => (
			<Checkbox
				aria-label='Готово'
				checked={row.done}
				onCheckedChange={(done) => {
					change({ done });
				}}
			/>
		)
	},
	{
		id: 'note',
		title: 'Комментарий',
		width: 190,
		cell: ({ note }) => note,
		edit: ({ row, change }) => (
			<TextArea
				aria-label='Комментарий'
				value={row.note}
				onValueChange={(note) => {
					change({ note });
				}}
			/>
		)
	}
];

const getCellRowKey = ({ id }: CellRow) => id;
const getOrderKey = ({ id }: Order) => id;

const applyChanges = <T extends { id: number }>(rows: readonly T[], changes: ReadonlyArray<RowChange<T>>): T[] => {
	const added = changes.filter(({ isNew }) => isNew).map(({ row }) => row);
	const kept = rows.map((row) => changes.find((change) => !change.isNew && change.key === row.id)?.row ?? row);

	return [...added, ...kept];
};

const createNextOrder = (orders: readonly Order[]): OrderValues => ({
	id: Math.max(0, ...orders.map(({ id }) => id)) + 1,
	client: '',
	city: 'Минск',
	sum: 0,
	comment: ''
});

/**
 * Двойной клик открывает строку в окне, кнопка «Добавить» открывает новую запись.
 * Для Тулы нужен комментарий, клиента «Занят» сервер не примет.
 */
function RowWindowExample() {
	const [orders, setOrders] = useState(createOrders);
	const rowForm = useGridRowForm<Order, OrderValues>({
		load: async (order) => {
			await delay(300);

			return { ...order, comment: '' };
		},
		required: ({ city }) => city === 'Тула' ? ['client', 'sum', 'comment'] : ['client', 'sum'],
		validate: ({ sum }) => ({ sum: sum !== null && sum < 0 ? 'Сумма не может быть меньше нуля' : undefined }),
		onSave: async ({ id, client, city, sum }, { isNew }) => {
			await delay(600);

			if (client.trim() === 'Занят') {
				throw new FormError('', { client: 'Такой клиент уже есть' });
			}

			const saved: Order = { id, client, city, sum: sum ?? 0 };

			setOrders((previous) => isNew
				? [...previous, saved]
				: previous.map((item) => item.id === id ? saved : item));
		}
	});

	return (
		<div style={{ display: 'grid', gap: 12, inlineSize: 780, maxInlineSize: '100%' }}>
			<div>
				<Button
					onClick={() => {
						rowForm.add(createNextOrder(orders));
					}}
				>
					Добавить
				</Button>
			</div>
			<Grid
				aria-label='Заказы'
				columns={orderColumns}
				rows={orders}
				getRowKey={getOrderKey}
				height={260}
				features={[rowForm.feature]}
			/>
			<GridRowWindow
				form={rowForm}
				title={({ isNew, row }) => isNew ? 'Новый заказ' : `Заказ ${String(row.id)}`}
				width={460}
			>
				{(form) => (
					<>
						<FormField form={form} name='client' label='Клиент'>
							{(field) => <Input {...field}/>}
						</FormField>
						<FormField form={form} name='city' label='Город'>
							{(field) => <DropDownList {...field} items={cities}/>}
						</FormField>
						<FormField form={form} name='sum' label='Сумма'>
							{(field) => <NumericInput {...field} decimals={2}/>}
						</FormField>
						{form.values.city === 'Тула' && (
							<FormField form={form} name='comment' label='Комментарий'>
								{(field) => <Input {...field}/>}
							</FormField>
						)}
					</>
				)}
			</GridRowWindow>
		</div>
	);
}

/** Ячейки правятся прямо в таблице: поля, дата, список и флажок. */
function CellsExample() {
	const [rows, setRows] = useState(createCellRows);
	const editing = useGridCellEditing<CellRow>({
		rows,
		getRowKey: getCellRowKey,
		onSave: async (changes) => {
			await delay(300);

			if (changes.some(({ row }) => row.sum < 0)) {
				throw new Error('Сумма не может быть меньше нуля');
			}

			setRows((previous) => applyChanges(previous, changes));
		}
	});

	return (
		<div style={{ inlineSize: 900, maxInlineSize: '100%' }}>
			<Grid
				aria-label='Заказы'
				columns={cellColumns}
				rows={rows}
				getRowKey={getCellRowKey}
				height={300}
				features={[editing.feature]}
			/>
		</div>
	);
}

/** Новая строка встаёт первой и открывается на правку. */
function NewRowExample() {
	const [rows, setRows] = useState(createCellRows);
	const editing = useGridCellEditing<CellRow>({
		rows,
		getRowKey: getCellRowKey,
		onSave: async (changes) => {
			await delay(400);
			setRows((previous) => applyChanges(previous, changes));
		}
	});
	const nextId = Math.max(0, ...rows.map(({ id }) => id)) + 1;

	return (
		<div style={{ display: 'grid', gap: 8, inlineSize: 900, maxInlineSize: '100%' }}>
			<div>
				<Button
					onClick={() => {
						editing.add({
							id: nextId,
							name: '',
							sum: 0,
							date: null,
							status: 'new',
							done: false,
							note: ''
						});
					}}
				>
					Добавить
				</Button>
			</div>
			<Grid
				aria-label='Заказы'
				columns={cellColumns}
				rows={rows}
				getRowKey={getCellRowKey}
				height={300}
				features={[editing.feature]}
			/>
		</div>
	);
}

/** Изменения копятся, кнопка «Сохранить» отправляет их одним запросом. */
function ManualExample() {
	const [rows, setRows] = useState(createCellRows);
	const [result, setResult] = useState('');
	const editing = useGridCellEditing<CellRow>({
		rows,
		getRowKey: getCellRowKey,
		manual: true,
		onSave: async (changes) => {
			await delay(400);
			setRows((previous) => applyChanges(previous, changes));
			setResult(`Сохранено изменённых строк: ${String(changes.length)}`);
		}
	});

	return (
		<div style={{ display: 'grid', gap: 8, inlineSize: 900, maxInlineSize: '100%' }}>
			<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
				<Button
					disabled={!editing.isChanged}
					onClick={() => {
						void editing.flush();
					}}
				>
					Сохранить
				</Button>
				{result && <span>{result}</span>}
			</div>
			<Grid
				aria-label='Заказы'
				columns={cellColumns}
				rows={rows}
				getRowKey={getCellRowKey}
				height={300}
				features={[editing.feature]}
			/>
		</div>
	);
}

const meta = {
	component: RowWindowExample
} satisfies Meta<typeof RowWindowExample>;

export default meta;

type Story = StoryObj<typeof meta>;

export const RowWindow: Story = {
	render: () => (
		<KitProvider>
			<RowWindowExample/>
		</KitProvider>
	)
};

export const Cells: Story = {
	render: () => <CellsExample/>
};

export const NewRow: Story = {
	render: () => <NewRowExample/>
};

export const Manual: Story = {
	render: () => <ManualExample/>
};
