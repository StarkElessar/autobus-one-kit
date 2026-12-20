import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { Button, ButtonVariant } from '#components/button';
import { Checkbox } from '#components/checkbox';
import { DatePicker } from '#components/date-picker';
import { DropDownList } from '#components/drop-down-list';
import { Field } from '#components/field';
import { Input } from '#components/input';
import { NumericInput } from '#components/numeric-input';
import { TextArea } from '#components/text-area';
import { Window } from '#components/window';

import {
	Grid,
	type GridColumn,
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

const createNextOrder = (orders: readonly Order[]): Order => ({
	id: Math.max(0, ...orders.map(({ id }) => id)) + 1,
	client: '',
	city: 'Минск',
	sum: 0
});

/** Двойной клик открывает строку в окне, кнопка «Добавить» открывает новую запись. */
function RowWindowExample() {
	const [orders, setOrders] = useState(createOrders);
	const form = useGridRowForm<Order>({
		onSave: async (order, { isNew }) => {
			await delay(600);

			if (!order.client.trim()) {
				throw new Error('Укажите клиента');
			}

			setOrders((previous) => isNew
				? [...previous, order]
				: previous.map((item) => item.id === order.id ? order : item));
		}
	});
	const error = form.error instanceof Error ? form.error.message : undefined;

	return (
		<div style={{ display: 'grid', gap: 12, inlineSize: 780, maxInlineSize: '100%' }}>
			<div>
				<Button
					onClick={() => {
						form.add(createNextOrder(orders));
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
				features={[form.feature]}
			/>
			{form.row && (
				<Window.Root
					title={form.isNew ? 'Новый заказ' : `Заказ ${String(form.row.id)}`}
					width={460}
					modal
					onClose={form.close}
				>
					<Window.Content>
						<fieldset
							disabled={form.isSaving}
							style={{ display: 'grid', gap: 8, minInlineSize: 0, margin: 0, padding: 0, border: 0 }}
						>
							<Field.Root error={error}>
								<Field.Label>Клиент</Field.Label>
								<Field.Control>
									<Input
										value={form.row.client}
										onValueChange={(client) => {
											form.change({ client });
										}}
									/>
								</Field.Control>
								<Field.Error/>
							</Field.Root>
							<Field.Root>
								<Field.Label>Город</Field.Label>
								<Field.Control>
									<DropDownList
										items={cities}
										value={form.row.city}
										onValueChange={(city) => {
											form.change({ city });
										}}
									/>
								</Field.Control>
							</Field.Root>
							<Field.Root>
								<Field.Label>Сумма</Field.Label>
								<Field.Control>
									<NumericInput
										decimals={2}
										value={form.row.sum}
										onValueChange={(sum) => {
											form.change({ sum: sum ?? 0 });
										}}
									/>
								</Field.Control>
							</Field.Root>
						</fieldset>
					</Window.Content>
					<Window.Actions>
						<Button onClick={form.close}>Отмена</Button>
						<Button
							variant={ButtonVariant.Primary}
							disabled={form.isSaving}
							onClick={() => {
								void form.save();
							}}
						>
							Сохранить
						</Button>
					</Window.Actions>
				</Window.Root>
			)}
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
	render: () => <RowWindowExample/>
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
