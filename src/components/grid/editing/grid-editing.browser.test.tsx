import '#styles/tokens.css';

import { act, StrictMode, useRef, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Checkbox } from '#components/checkbox';
import { DatePicker } from '#components/date-picker';
import { DropDownList } from '#components/drop-down-list';
import { type FormApi, FormField } from '#components/form';
import { Input } from '#components/input';
import { KitProvider } from '#components/kit-provider';
import { NumericInput } from '#components/numeric-input';
import { TextArea } from '#components/text-area';
import { Window } from '#components/window';
import { Popup } from '#internal';
import { createDate } from '#internal/date/date';
import { applyTheme } from '#storybook/themes';

import {
	Grid,
	type GridColumn,
	type GridQuery,
	type GridRowForm,
	GridRowWindow,
	type GridRowWindowProps,
	type GridSort,
	type RowChange,
	type RowInfo,
	type RowLoad,
	useGridCellEditing,
	useGridGrouping,
	useGridRowForm,
	useGridSelection
} from '../index';

interface Row {
	id: number;
	name: string;
	amount: number;
	date: Date | null;
	status: string;
	note: string;
	done: boolean;
}

interface Status {
	id: string;
	text: string;
}

const statuses: Status[] = [
	{ id: 'new', text: 'Новый' },
	{ id: 'work', text: 'В работе' },
	{ id: 'done', text: 'Готов' }
];

const statusText = (id: string) => statuses.find((status) => status.id === id)?.text ?? id;

const showDate = (date: Date | null) => {
	if (!date) {
		return '';
	}

	const day = String(date.getDate()).padStart(2, '0');
	const month = String(date.getMonth() + 1).padStart(2, '0');

	return `${day}.${month}.${String(date.getFullYear())}`;
};

const createRows = (count = 4): Row[] => Array.from({ length: count }, (_, index): Row => ({
	id: index + 1,
	name: `Строка ${String(index + 1)}`,
	amount: (index + 1) * 100,
	date: createDate(2026, 11, 18 + index % 5),
	status: statuses[index % statuses.length]?.id ?? 'new',
	note: `Заметка ${String(index + 1)}`,
	done: index % 2 === 0
}));

const baseRows = createRows();
const getRowKey = ({ id }: Row) => id;

const columns: Array<GridColumn<Row>> = [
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
		id: 'amount',
		title: 'Сумма',
		width: 130,
		cell: ({ amount }) => amount,
		edit: ({ row, change }) => (
			<NumericInput
				aria-label='Сумма'
				value={row.amount}
				onValueChange={(amount) => {
					change({ amount: amount ?? 0 });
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
		groupValue: ({ status }) => status,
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
		id: 'note',
		title: 'Комментарий',
		width: 160,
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
	}
];

const shortColumns = columns.filter(({ id }) => ['id', 'name', 'amount'].includes(id));

const plainColumns: Array<GridColumn<Row>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{
		id: 'name',
		title: 'Имя',
		width: 150,
		cell: ({ name }) => name,
		edit: ({ row }) => <span>{row.name}</span>
	}
];

interface PopupEditProps {
	row: Row;
	change: (patch: Partial<Row>) => void;
	withInput?: boolean;
}

function PopupEdit({
	row,
	change,
	withInput = false
}: PopupEditProps) {
	const anchorRef = useRef<HTMLInputElement>(null);

	return (
		<span>
			<Input
				ref={anchorRef}
				aria-label='Имя со списком'
				value={row.name}
				onValueChange={(name) => {
					change({ name });
				}}
			/>
			<Popup anchor={anchorRef} onClose={() => undefined}>
				{withInput ? <input aria-label='Поле панели'/> : <div>Панель</div>}
			</Popup>
		</span>
	);
}

const popupColumns: Array<GridColumn<Row>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{
		id: 'name',
		title: 'Имя',
		width: 180,
		cell: ({ name }) => name,
		edit: ({ row, change }) => <PopupEdit row={row} change={change}/>
	}
];

const popupInputColumns: Array<GridColumn<Row>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{
		id: 'name',
		title: 'Имя',
		width: 180,
		cell: ({ name }) => name,
		edit: ({ row, change }) => <PopupEdit row={row} change={change} withInput/>
	}
];

const createNewRow = (rows: readonly Row[]): Row => {
	const id = Math.max(0, ...rows.map((row) => row.id)) + 1;

	return { id, name: '', amount: 0, date: null, status: 'new', note: '', done: false };
};

interface ExampleProps {
	rows: readonly Row[];
	onSave: (changes: ReadonlyArray<RowChange<Row>>) => Promise<void>;
	canEdit?: ((row: Row, columnId: string) => boolean) | undefined;
	manual?: boolean;
	multiple?: boolean;
	groups?: readonly GridSort[];
	columns?: Array<GridColumn<Row>>;
	height?: number;
	width?: number;
	withAdd?: boolean;
	withFlush?: boolean;
	newRow?: Row;
}

function Example({
	rows,
	onSave,
	canEdit,
	manual = false,
	multiple,
	groups,
	columns: givenColumns = columns,
	height = 300,
	width = 760,
	withAdd = false,
	withFlush = false,
	newRow
}: ExampleProps) {
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20, groups });
	const [flushResult, setFlushResult] = useState('');
	const grouping = useGridGrouping<Row>({ query, onQueryChange: setQuery });
	const selection = useGridSelection<Row>({ getRowKey, multiple });
	const editing = useGridCellEditing<Row>({ rows, getRowKey, onSave, canEdit, manual });
	const features = [
		...groups ? [grouping] : [],
		...multiple === undefined ? [] : [selection],
		editing.feature
	];

	const flush = async () => {
		const ok = await editing.flush();

		setFlushResult(ok ? 'Сохранено' : 'Не сохранено');
	};

	return (
		<div style={{ display: 'grid', gap: 8, inlineSize: width }}>
			{withAdd && (
				<button
					type='button'
					style={{ justifySelf: 'start' }}
					onClick={() => {
						editing.add(newRow ?? createNewRow(rows));
					}}
				>
					Добавить
				</button>
			)}
			{withFlush && (
				<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
					<button
						type='button'
						onClick={() => {
							void flush();
						}}
					>
						Сохранить всё
					</button>
					<output aria-label='Итог сохранения'>{flushResult}</output>
				</div>
			)}
			<Grid aria-label='Заказы' columns={givenColumns} rows={rows} getRowKey={getRowKey} height={height} features={features}/>
			<button type='button' style={{ justifySelf: 'start' }}>Снаружи</button>
		</div>
	);
}

const example = (props: ExampleProps) => <StrictMode><Example {...props}/></StrictMode>;
const plainExample = (props: ExampleProps) => <Example {...props}/>;

interface SavedRowProps {
	initialRows: readonly Row[];
	onSave: (row: Row) => Promise<void>;
}

function SavedRowExample({
	initialRows,
	onSave
}: SavedRowProps) {
	const [rows, setRows] = useState(initialRows);
	const editing = useGridCellEditing<Row>({
		rows,
		getRowKey,
		onSave: (changes) => {
			const saved = changes[0]?.row;

			if (!saved) {
				return Promise.resolve();
			}

			setRows((previous) => [...previous, saved]);

			return onSave(saved);
		}
	});

	return (
		<div style={{ display: 'grid', gap: 8, inlineSize: 760 }}>
			<button
				type='button'
				style={{ justifySelf: 'start' }}
				onClick={() => {
					editing.add(createNewRow(rows));
				}}
			>
				Добавить
			</button>
			<Grid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={240} features={[editing.feature]}/>
			<button type='button' style={{ justifySelf: 'start' }}>Снаружи</button>
		</div>
	);
}

interface FormRow {
	id: number;
	client: string;
	city: string;
	sum: number | null;
}

const formRows: FormRow[] = [
	{ id: 1, client: 'Анна', city: 'Минск', sum: 100 },
	{ id: 2, client: 'Борис', city: 'Казань', sum: 250 },
	{ id: 3, client: 'Вера', city: 'Тула', sum: 400 }
];

const cities = [
	{ id: 'Минск', text: 'Минск' },
	{ id: 'Казань', text: 'Казань' },
	{ id: 'Тула', text: 'Тула' }
];

const formColumns: Array<GridColumn<FormRow>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', width: 180, cell: ({ client }) => client },
	{ id: 'city', title: 'Город', width: 150, cell: ({ city }) => city },
	{ id: 'sum', title: 'Сумма', width: 140, cell: ({ sum }) => sum ?? '' }
];

const createFormRow = (rows: readonly FormRow[]): FormRow => ({
	id: Math.max(0, ...rows.map((row) => row.id)) + 1,
	client: '',
	city: 'Минск',
	sum: 0
});

const defaultTitle = ({ isNew, row }: RowInfo<FormRow>) => (isNew ? 'Новый заказ' : `Заказ ${String(row.id)}`);

interface RowWindowProps {
	initialRows?: readonly FormRow[];
	onSave?: (values: FormRow, info: RowInfo<FormRow>) => Promise<void>;
	canEdit?: (row: FormRow) => boolean;
	newRow?: FormRow;
	load?: RowLoad<FormRow, FormRow>;
	title?: GridRowWindowProps<FormRow, FormRow>['title'];
	onForm?: (form: FormApi<FormRow>) => void;
	onTitle?: (info: RowInfo<FormRow>) => void;
	onRows?: (setRows: (rows: readonly FormRow[]) => void) => void;
	onRowForm?: (rowForm: GridRowForm<FormRow>) => void;
	doubleSave?: boolean;
}

function RowWindowExample({
	initialRows = formRows,
	onSave: givenSave,
	canEdit,
	newRow,
	load,
	title,
	onForm,
	onTitle,
	onRows,
	onRowForm,
	doubleSave = false
}: RowWindowProps) {
	const [rows, setRows] = useState<readonly FormRow[]>(initialRows);
	const [saveResult, setSaveResult] = useState('');
	const form = useGridRowForm<FormRow>({
		canEdit,
		load,
		onSave: async (values, info) => {
			if (givenSave) {
				await givenSave(values, info);
			}

			setRows((previous) => info.isNew
				? [...previous, values]
				: previous.map((item) => item.id === values.id ? values : item));
		}
	});

	onRows?.(setRows);
	onRowForm?.(form);

	return (
		<div style={{ display: 'grid', gap: 8, inlineSize: 760 }}>
			<button
				type='button'
				style={{ justifySelf: 'start' }}
				onClick={() => {
					form.add(newRow ?? createFormRow(rows));
				}}
			>
				Добавить
			</button>
			<Grid
				aria-label='Заказы'
				columns={formColumns}
				rows={rows}
				getRowKey={({ id }) => id}
				height={240}
				features={[form.feature]}
			/>
			<GridRowWindow
				form={form}
				title={(info) => {
					onTitle?.(info);

					if (typeof title === 'function') {
						return title(info);
					}

					return title ?? defaultTitle(info);
				}}
				width={440}
			>
				{(form) => {
					onForm?.(form);

					return (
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
							{doubleSave && (
								<button
									type='button'
									onClick={() => {
										void Promise.all([form.save(), form.save()]).then((results) => {
											setSaveResult(results.map((result) => result ? 'да' : 'нет').join(','));
										});
									}}
								>
									Сохранить дважды
								</button>
							)}
						</>
					);
				}}
			</GridRowWindow>
			{doubleSave && <output aria-label='Итог двойного сохранения'>{saveResult}</output>}
		</div>
	);
}

interface FormCopyProps {
	source: FormRow;
}

function FormCopyExample({ source }: FormCopyProps) {
	const form = useGridRowForm<FormRow>({ onSave: () => Promise.resolve() });

	return (
		<KitProvider>
			<button
				type='button'
				onClick={() => {
					form.open(source);
				}}
			>
				Открыть
			</button>
			<GridRowWindow form={form} title={defaultTitle} width={440}>
				{(form) => (
					<>
						<FormField form={form} name='client' label='Клиент'>
							{(field) => <Input {...field}/>}
						</FormField>
						<output aria-label='Копия строки'>{form.values === source ? 'тот же' : 'копия'}</output>
					</>
				)}
			</GridRowWindow>
		</KitProvider>
	);
}

interface WindowGridProps {
	onClose: () => void;
	onSave: (changes: ReadonlyArray<RowChange<Row>>) => Promise<void>;
}

function WindowGridExample({ onClose, onSave }: WindowGridProps) {
	const [rows] = useState(baseRows);
	const editing = useGridCellEditing<Row>({ rows, getRowKey, onSave });

	return (
		<Window.Root title='Форма' width={620} onClose={onClose}>
			<Window.Content>
				<Grid aria-label='Заказы' columns={columns} rows={rows} getRowKey={getRowKey} height={220} features={[editing.feature]}/>
			</Window.Content>
		</Window.Root>
	);
}

interface Deferred<T = void> {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (error: unknown) => void;
}

const deferred = <T = void>(): Deferred<T> => {
	const result: Deferred<T> = {
		promise: new Promise<T>(() => undefined),
		resolve: () => undefined,
		reject: () => undefined
	};

	result.promise = new Promise<T>((resolve, reject) => {
		result.resolve = resolve;
		result.reject = reject;
	});

	return result;
};

const resolvedSave = () => vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => Promise.resolve());

const table = () => page.getByRole('table', { name: 'Заказы' }).element() as HTMLTableElement;
const headBottom = () => table().tHead?.getBoundingClientRect().bottom ?? 0;
const lines = () => [...table().querySelectorAll('tbody tr[data-index]')] as HTMLTableRowElement[];
const row = (index: number) => lines()[index] as HTMLTableRowElement;
const columnIndex = (id: string) => [...(table().tHead?.rows[0]?.cells ?? [])]
	.findIndex((cell) => cell.dataset.column === id);
const cell = (rowIndex: number, columnId: string) => row(rowIndex).cells[columnIndex(columnId)] as HTMLElement;
const wrapper = (rowIndex: number, columnId: string) => cell(rowIndex, columnId).firstElementChild as HTMLElement;
const cellInRow = (line: HTMLTableRowElement, columnId: string) => line.cells[columnIndex(columnId)] as HTMLElement;
const wrapperInRow = (line: HTMLTableRowElement, columnId: string) => cellInRow(line, columnId).firstElementChild as HTMLElement;
const rowById = (id: number) => lines()
	.find((line) => line.cells[columnIndex('id')]?.textContent === String(id)) as HTMLTableRowElement;
const scroller = () => table().parentElement as HTMLElement;
const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const renderRowWindow = (props: RowWindowProps) => render(
	<StrictMode>
		<KitProvider>
			<RowWindowExample {...props}/>
		</KitProvider>
	</StrictMode>
);

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

afterEach(() => {
	vi.useRealTimers();
});

test('GE-1: двойной клик открывает копию строки, исходный объект не меняется', async () => {
	const source: FormRow = { id: 1, client: 'Анна', city: 'Минск', sum: 100 };
	const onSave = vi.fn<(values: FormRow, info: RowInfo<FormRow>) => Promise<void>>(() => Promise.resolve());

	await renderRowWindow({ initialRows: [source], onSave });
	await userEvent.dblClick(cell(0, 'client'));

	const dialog = page.getByRole('dialog', { name: 'Заказ 1' });
	const input = page.getByRole('textbox', { name: 'Клиент' });

	await expect.element(dialog).toBeVisible();
	await expect.element(input).toHaveValue('Анна');
	await input.fill('Анна новая');
	expect(source).toEqual({ id: 1, client: 'Анна', city: 'Минск', sum: 100 });

	await userEvent.click(page.getByRole('button', { name: 'Сохранить', exact: true }));
	await expect.poll(() => page.getByRole('dialog', { name: 'Заказ 1' }).query()).toBeNull();
	expect(onSave).toHaveBeenCalledExactlyOnceWith(
		{ id: 1, client: 'Анна новая', city: 'Минск', sum: 100 },
		{ isNew: false, row: source }
	);
	expect(source).toEqual({ id: 1, client: 'Анна', city: 'Минск', sum: 100 });
});

test('GE-1: двойной клик по запрещённой строке окно не открывает', async () => {
	await renderRowWindow({ initialRows: formRows, canEdit: ({ id }) => id !== 2 });
	await userEvent.dblClick(cell(1, 'client'));
	await frames();
	expect(page.getByRole('dialog').query()).toBeNull();
});

test('GE-1: синхронный load сразу даёт значения, без индикатора, и получает AbortSignal', async () => {
	const load = vi.fn<RowLoad<FormRow, FormRow>>((row) => ({
		...row,
		client: 'Из загрузки',
		city: 'Тула',
		sum: 777
	}));

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], load });
	await userEvent.dblClick(cell(0, 'client'));

	const dialog = page.getByRole('dialog', { name: 'Заказ 1' });

	await expect.element(dialog).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Из загрузки');
	await expect.element(page.getByRole('combobox', { name: 'Город' })).toHaveTextContent('Тула');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveValue('777,00');
	expect(page.getByRole('status').query()).toBeNull();
	expect(load).toHaveBeenCalledOnce();
	expect(load.mock.calls[0]?.[0]).toBe(formRows[0]);
	expect(load.mock.calls[0]?.[1].signal).toBeInstanceOf(AbortSignal);
});

test('GE-1: значения синхронного load видны в том же проходе, без ожидания', async () => {
	let rowForm: GridRowForm<FormRow> | undefined;
	const load = vi.fn<RowLoad<FormRow, FormRow>>((row) => ({ ...row, client: 'Сразу' }));

	await renderRowWindow({
		initialRows: formRows, load, onRowForm: (current) => {
			rowForm = current;
		}
	});

	act(() => {
		rowForm?.open(formRows[0] as FormRow);
	});

	expect(document.querySelector('[role="status"]')).toBeNull();
	expect(document.querySelector<HTMLInputElement>('dialog input')?.value).toBe('Сразу');
});

test('GE-2: новая запись открывается с заполненными значениями и появляется в таблице после сохранения', async () => {
	const newRow: FormRow = { id: 4, client: 'Заранее', city: 'Казань', sum: 250 };
	const onSave = vi.fn<(values: FormRow, info: RowInfo<FormRow>) => Promise<void>>(() => Promise.resolve());
	const titleInfos: RowInfo<FormRow>[] = [];

	await renderRowWindow({
		initialRows: formRows,
		newRow,
		onSave,
		onTitle: (info) => {
			titleInfos.push(info);
		}
	});
	const before = lines().length;

	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));

	const dialog = page.getByRole('dialog', { name: 'Новый заказ' });

	await expect.element(dialog).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Заранее');
	await expect.element(page.getByRole('combobox', { name: 'Город' })).toHaveTextContent('Казань');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveValue('250,00');
	expect(titleInfos[titleInfos.length - 1]).toEqual({ isNew: true, row: null });
	expect(lines()).toHaveLength(before);

	await userEvent.click(page.getByRole('button', { name: 'Сохранить', exact: true }));
	await expect.poll(() => page.getByRole('dialog', { name: 'Новый заказ' }).query()).toBeNull();
	expect(onSave).toHaveBeenCalledExactlyOnceWith(newRow, { isNew: true, row: null });
	expect(lines()).toHaveLength(before + 1);
	expect(table().textContent).toContain('Заранее');
});

test('GE-3: успешный onSave закрывает окно', async () => {
	const next = deferred();
	const onSave = vi.fn<(values: FormRow, info: RowInfo<FormRow>) => Promise<void>>(() => next.promise);

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], onSave });
	await userEvent.dblClick(cell(0, 'client'));
	await userEvent.click(page.getByRole('button', { name: 'Сохранить', exact: true }));
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	next.resolve();
	await expect.poll(() => page.getByRole('dialog', { name: 'Заказ 1' }).query()).toBeNull();
});

test('GE-3: пока идёт сохранение кнопка недоступна, второй раз не сохранить, ошибка оставляет введённое', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(values: FormRow, info: RowInfo<FormRow>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], onSave });
	await userEvent.dblClick(cell(0, 'client'));

	const input = page.getByRole('textbox', { name: 'Клиент' });
	const save = page.getByRole('button', { name: 'Сохранить', exact: true });

	await input.fill('Новое имя');
	await userEvent.click(save);
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await expect.element(save).toBeDisabled();

	save.element().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();
	expect(onSave).toHaveBeenCalledOnce();

	queue[0]?.reject(new Error('Сервер недоступен'));

	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	await expect.element(input).toHaveValue('Новое имя');
	await expect.element(save).not.toBeDisabled();
	await expect.element(page.getByText('Сервер недоступен')).toBeVisible();
});

test('GE-17: пока load не завершён, идёт индикатор и «Сохранить» недоступна, потом поля заполняются', async () => {
	const pending = deferred<FormRow>();
	const load = vi.fn<RowLoad<FormRow, FormRow>>(() => pending.promise);

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], load });
	await userEvent.dblClick(cell(0, 'client'));

	const dialog = page.getByRole('dialog', { name: 'Заказ 1' });
	const save = page.getByRole('button', { name: 'Сохранить', exact: true });

	await expect.element(dialog).toBeVisible();
	await expect.element(page.getByRole('status')).toBeVisible();
	await expect.element(save).toBeDisabled();
	expect(page.getByRole('textbox', { name: 'Клиент' }).query()).toBeNull();

	pending.resolve({ id: 1, client: 'Сервер', city: 'Казань', sum: 555 });

	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Сервер');
	await expect.element(page.getByRole('combobox', { name: 'Город' })).toHaveTextContent('Казань');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveValue('555,00');
	expect(page.getByRole('status').query()).toBeNull();
	await expect.element(save).not.toBeDisabled();
});

test('GE-17: отказ load показывает «Нет связи» и «Повторить», повтор загружает поля', async () => {
	const pending = deferred<FormRow>();
	let isFirst = true;
	const load = vi.fn<RowLoad<FormRow, FormRow>>((row) => {
		if (isFirst) {
			isFirst = false;

			return pending.promise;
		}

		return { ...row, client: 'После повтора', sum: 300 };
	});

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], load });
	await userEvent.dblClick(cell(0, 'client'));
	await expect.element(page.getByRole('status')).toBeVisible();
	pending.reject(new Error('Нет связи'));

	await expect.element(page.getByText('Нет связи')).toBeVisible();
	const retry = page.getByRole('button', { name: 'Повторить', exact: true });

	await expect.element(retry).toBeVisible();
	await userEvent.click(retry);
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('После повтора');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveValue('300,00');
	expect(page.getByText('Нет связи').query()).toBeNull();
	expect(load).toHaveBeenCalledTimes(2);
	expect(load.mock.calls[1]?.[1].signal).toBeInstanceOf(AbortSignal);
});

test('GE-17: отказ load не Error показывает «Не удалось загрузить»', async () => {
	const pending = deferred<FormRow>();
	const load = vi.fn<RowLoad<FormRow, FormRow>>(() => pending.promise);

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], load });
	await userEvent.dblClick(cell(0, 'client'));
	await expect.element(page.getByRole('status')).toBeVisible();
	pending.reject('не ошибка');

	await expect.element(page.getByText('Не удалось загрузить')).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Повторить', exact: true })).toBeVisible();
});

test('GE-18: закрытие во время load отменяет signal, запоздалый ответ не трогает новое окно', async () => {
	const first = deferred<FormRow>();
	const signals: AbortSignal[] = [];
	const load = vi.fn<RowLoad<FormRow, FormRow>>((row, { signal }) => {
		signals.push(signal);

		return row.id === 1 ? first.promise : { ...row, client: 'Вторая строка' };
	});

	await renderRowWindow({ initialRows: formRows, load });
	await userEvent.dblClick(cell(0, 'client'));
	await expect.element(page.getByRole('status')).toBeVisible();
	await userEvent.click(page.getByRole('button', { name: 'Отмена', exact: true }));
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
	expect(signals[0]?.aborted).toBe(true);

	await userEvent.dblClick(cell(1, 'client'));
	const second = page.getByRole('dialog', { name: 'Заказ 2' });

	await expect.element(second).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Вторая строка');

	first.resolve({ id: 1, client: 'Запоздалая строка', city: 'Минск', sum: 100 });
	await frames();

	await expect.element(second).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Вторая строка');
	expect(page.getByRole('dialog', { name: 'Заказ 1' }).query()).toBeNull();
});

test('GE-18: другое окно, открытое во время загрузки, отменяет signal прежнего', async () => {
	let rowForm: GridRowForm<FormRow> | undefined;
	const signals: AbortSignal[] = [];
	const load = vi.fn<RowLoad<FormRow, FormRow>>((row, { signal }) => {
		signals.push(signal);

		return row.id === 1 ? deferred<FormRow>().promise : row;
	});

	await renderRowWindow({
		initialRows: formRows, load, onRowForm: (current) => {
			rowForm = current;
		}
	});
	await userEvent.dblClick(cell(0, 'client'));
	await expect.element(page.getByRole('status')).toBeVisible();

	act(() => {
		rowForm?.open(formRows[1] as FormRow);
	});

	await expect.element(page.getByRole('dialog', { name: 'Заказ 2' })).toBeVisible();
	expect(signals[0]?.aborted).toBe(true);
	expect(signals[1]?.aborted).toBe(false);
});

test('GE-17: load бросил ошибку сразу: окно с её текстом и «Повторить»', async () => {
	const load = vi.fn<RowLoad<FormRow, FormRow>>(() => {
		throw new Error('Сломалось');
	});

	await renderRowWindow({ initialRows: formRows, load });
	await userEvent.dblClick(cell(0, 'client'));

	await expect.element(page.getByText('Сломалось')).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Повторить' })).toBeVisible();
	expect(page.getByRole('textbox', { name: 'Клиент' }).query()).toBeNull();
});

test('GE-18: страница ушла во время загрузки: signal отменён', async () => {
	const signals: AbortSignal[] = [];
	const load = vi.fn<RowLoad<FormRow, FormRow>>((_row, { signal }) => {
		signals.push(signal);

		return deferred<FormRow>().promise;
	});

	const screen = await renderRowWindow({ initialRows: formRows, load });

	await userEvent.dblClick(cell(0, 'client'));
	await expect.element(page.getByRole('status')).toBeVisible();
	expect(signals[0]?.aborted).toBe(false);

	await screen.unmount();
	expect(signals[0]?.aborted).toBe(true);
});

test('GE-18: запоздалый change из первого окна не меняет второе', async () => {
	let currentForm: FormApi<FormRow> | undefined;
	const load = vi.fn<RowLoad<FormRow, FormRow>>((row) => row);

	await renderRowWindow({
		initialRows: formRows,
		load,
		onForm: (form) => {
			currentForm = form;
		}
	});
	await userEvent.dblClick(cell(0, 'client'));
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Анна');
	const firstForm = currentForm;

	if (!firstForm) {
		throw new Error('Форма первого окна не открыта');
	}

	await userEvent.click(page.getByRole('button', { name: 'Отмена', exact: true }));
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();

	await userEvent.dblClick(cell(1, 'client'));
	await expect.element(page.getByRole('dialog', { name: 'Заказ 2' })).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Борис');

	act(() => {
		firstForm.change({ client: 'Чужая правка' });
	});
	await frames();

	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Борис');
});

test('GE-19: без изменений крестик, Esc и «Отмена» закрывают без вопроса', async () => {
	await renderRowWindow({ initialRows: formRows });

	for (const close of [
		async () => {
			await userEvent.click(page.getByRole('button', { name: 'Закрыть', exact: true }));
		},
		async () => {
			await userEvent.keyboard('{Escape}');
		},
		async () => {
			await userEvent.click(page.getByRole('button', { name: 'Отмена', exact: true }));
		}
	]) {
		await userEvent.dblClick(cell(0, 'client'));
		await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
		await close();
		await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
		expect(page.getByRole('alertdialog').query()).toBeNull();
	}
});

test('GE-19: изменение спрашивает «Закрыть без сохранения?», отмена оставляет окно, «Да» закрывает', async () => {
	await renderRowWindow({ initialRows: formRows });
	await userEvent.dblClick(cell(0, 'client'));

	const input = page.getByRole('textbox', { name: 'Клиент' });

	await input.fill('Новое имя');
	await userEvent.click(page.getByRole('button', { name: 'Закрыть', exact: true }));

	const confirm = page.getByRole('alertdialog', { name: 'Закрыть без сохранения?' });

	await expect.element(confirm).toBeVisible();
	await userEvent.click(confirm.getByRole('button', { name: 'Отмена', exact: true }));
	await expect.poll(() => page.getByRole('alertdialog').query()).toBeNull();
	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	await expect.element(input).toHaveValue('Новое имя');

	await userEvent.click(page.getByRole('button', { name: 'Закрыть', exact: true }));
	await expect.element(page.getByRole('alertdialog', { name: 'Закрыть без сохранения?' })).toBeVisible();
	await userEvent.click(page.getByRole('alertdialog').getByRole('button', { name: 'Да', exact: true }));
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
});

test('GE-19: Esc в поле и отказ в вопросе возвращают фокус в это поле', async () => {
	await renderRowWindow({ initialRows: formRows });
	await userEvent.dblClick(cell(0, 'client'));

	const input = page.getByRole('textbox', { name: 'Клиент' });

	await input.fill('Новое имя');
	await userEvent.keyboard('{Escape}');

	const confirm = page.getByRole('alertdialog', { name: 'Закрыть без сохранения?' });

	await expect.element(confirm).toBeVisible();
	await userEvent.click(confirm.getByRole('button', { name: 'Отмена', exact: true }));
	await expect.poll(() => page.getByRole('alertdialog').query()).toBeNull();
	await expect.element(input).toHaveFocus();
});

test('GE-19: набранное в NumericInput без ухода с поля считается изменением при Esc', async () => {
	await renderRowWindow({ initialRows: [formRows[0] as FormRow] });
	await userEvent.dblClick(cell(0, 'client'));

	const sum = page.getByRole('textbox', { name: 'Сумма' });

	await sum.fill('250');
	await userEvent.keyboard('{Escape}');

	await expect.element(page.getByRole('alertdialog', { name: 'Закрыть без сохранения?' })).toBeVisible();
});

test('GE-20: пока идёт сохранение, крестик, Esc и «Отмена» окно не закрывают и вопроса нет', async () => {
	const pending = deferred();
	const onSave = vi.fn<(values: FormRow, info: RowInfo<FormRow>) => Promise<void>>(() => pending.promise);

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], onSave });
	await userEvent.dblClick(cell(0, 'client'));

	const input = page.getByRole('textbox', { name: 'Клиент' });

	await input.fill('Новое имя');
	await userEvent.click(page.getByRole('button', { name: 'Сохранить', exact: true }));
	await expect.poll(() => onSave.mock.calls.length).toBe(1);

	await userEvent.click(page.getByRole('button', { name: 'Закрыть', exact: true }));
	await frames();
	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	expect(page.getByRole('alertdialog').query()).toBeNull();

	await userEvent.keyboard('{Escape}');
	await frames();
	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	expect(page.getByRole('alertdialog').query()).toBeNull();

	const cancel = page.getByRole('button', { name: 'Отмена', exact: true });

	await expect.element(cancel).toBeDisabled();
	cancel.element().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();
	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	expect(page.getByRole('alertdialog').query()).toBeNull();

	pending.resolve();
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
});

test('GE-21: окно модальное, с кнопками и заголовком от строки, форма монтируется только при открытии', async () => {
	await renderRowWindow({
		initialRows: formRows,
		title: ({ isNew, row }) => (isNew ? 'Новый заказ' : `Заказ ${String(row.id)} ${row.client}`)
	});
	expect(page.getByRole('textbox', { name: 'Клиент' }).query()).toBeNull();
	expect(page.getByRole('dialog').query()).toBeNull();

	await userEvent.dblClick(cell(0, 'client'));

	const dialog = page.getByRole('dialog', { name: 'Заказ 1 Анна' });

	await expect.element(dialog).toBeVisible();
	expect(dialog.element().matches(':modal')).toBe(true);
	await expect.element(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Отмена', exact: true })).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toBeVisible();

	await userEvent.click(page.getByRole('button', { name: 'Отмена', exact: true }));
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
	expect(page.getByRole('textbox', { name: 'Клиент' }).query()).toBeNull();
	expect(page.getByRole('textbox', { name: 'Сумма' }).query()).toBeNull();
});

test('GE-22: обновление rows таблицы не стирает введённое в открытом окне', async () => {
	let updateRows: ((rows: readonly FormRow[]) => void) | undefined;

	await renderRowWindow({
		initialRows: formRows,
		onRows: (setRows) => {
			updateRows = setRows;
		}
	});
	await userEvent.dblClick(cell(0, 'client'));

	const input = page.getByRole('textbox', { name: 'Клиент' });

	await input.fill('В процессе');
	const update = updateRows;

	if (!update) {
		throw new Error('Обновление строк недоступно');
	}

	act(() => {
		update([...formRows, { id: 4, client: 'Галина', city: 'Тула', sum: 500 }]);
	});
	await frames();

	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	await expect.element(input).toHaveValue('В процессе');
	expect(lines()).toHaveLength(4);
});

test('GE-4: клик открывает контрол и ставит в него фокус', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'name'));

	const input = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(input).toHaveValue((baseRows[0] as Row).name);
	expect(document.activeElement).toBe(input.element());
});

test('GE-4: высота строки при открытии ячейки с полями не меняется больше чем на пиксель', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await frames(3);

	for (const columnId of ['name', 'amount', 'date', 'status']) {
		const before = row(0).getBoundingClientRect().height;

		await userEvent.click(wrapper(0, columnId));
		await frames(2);
		const after = row(0).getBoundingClientRect().height;

		expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
		await userEvent.keyboard('{Escape}');
		await frames(2);
	}
});

test('GE-4: колонка без edit и запрещённая строка не открываются', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, canEdit: (row) => row.id !== 2 }));
	await userEvent.click(cell(0, 'id'));
	expect(page.getByRole('textbox').query()).toBeNull();

	await userEvent.click(wrapper(1, 'name'));
	await frames();
	expect(page.getByRole('textbox').query()).toBeNull();
	expect(row(1).hasAttribute('data-opened')).toBe(false);

	await userEvent.click(wrapper(0, 'name'));
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toBeInTheDocument();
});

test('GE-4: вместе с множественным выбором клик отмечает строку и открывает ячейку', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, multiple: true }));
	await userEvent.click(wrapper(0, 'name'));

	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toBeInTheDocument();
	expect(row(0).hasAttribute('data-selected')).toBe(true);
	expect(document.activeElement).toBe(page.getByRole('textbox', { name: 'Имя' }).element());
});

test('GE-4: в недоступной части fieldset ячейка не открывается', async () => {
	const onSave = resolvedSave();

	await render(
		<StrictMode>
			<fieldset disabled>
				<Example rows={baseRows} onSave={onSave}/>
			</fieldset>
		</StrictMode>
	);
	await userEvent.click(wrapper(0, 'name'));
	await frames();
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(row(0).hasAttribute('data-opened')).toBe(false);
});

test('GE-5: Enter сохраняет, Esc возвращает прежнее, без изменений не сохраняется', async () => {
	const onSave = resolvedSave();
	const firstRow = baseRows[0] as Row;

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Изменено');
	await userEvent.keyboard('{Enter}');

	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]).toEqual([
		{ key: 1, row: { ...firstRow, name: 'Изменено' }, patch: { name: 'Изменено' }, isNew: false }
	]);
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();

	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Не должно сохраниться');
	await userEvent.keyboard('{Escape}');
	await frames();
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(onSave).toHaveBeenCalledOnce();
	expect(cell(0, 'name').textContent).toBe(firstRow.name);

	await userEvent.click(wrapper(0, 'name'));
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(onSave).toHaveBeenCalledOnce();
});

test('GE-5: уход кликом мимо сохраняет изменённое', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Мимо');
	await userEvent.click(page.getByRole('button', { name: 'Снаружи', exact: true }));

	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ name: 'Мимо' });
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
});

test('GE-5: Enter в TextArea переносит строку и не закрывает ячейку', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'note'));

	const area = page.getByRole('textbox', { name: 'Комментарий' });

	await expect.element(area).toHaveFocus();
	await area.fill('');
	await userEvent.type(area, 'Первая{Enter}Вторая');
	await expect.element(area).toHaveValue('Первая\nВторая');
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-5: Esc в открытом списке DropDownList закрывает список, а не правку', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'status'));

	const control = page.getByRole('combobox', { name: 'Статус' });

	await expect.element(control).toHaveFocus();
	await control.click();
	await expect.element(page.getByRole('listbox')).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => page.getByRole('listbox').query()).toBeNull();
	expect(control.query()).not.toBeNull();
	await expect.element(control).toHaveFocus();
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-5: выбор даты мышью в календаре не закрывает ячейку раньше времени', async () => {
	vi.useFakeTimers({ toFake: ['Date'], now: createDate(2026, 11, 19, 12) });

	const onSave = resolvedSave();
	const rows: Row[] = [{ ...(baseRows[0] as Row), date: createDate(2026, 11, 18) }];

	await render(example({ rows, onSave }));
	await userEvent.click(wrapper(0, 'date'));

	const input = page.getByRole('textbox', { name: 'Дата' });

	await expect.element(input).toHaveFocus();
	await input.click();
	await expect.element(page.getByRole('group', { name: 'Календарь' })).toBeVisible();
	await page.getByRole('gridcell').getByRole('button', { name: /^вторник, 15 декабря/ }).click();
	await frames();
	expect(input.query()).not.toBeNull();
	await expect.element(input).toHaveValue('15.12.2026');
	expect(document.activeElement).toBe(input.element());
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-5: прокрутка не убирает открытую ячейку и не сохраняет, после возврата Enter сохраняет', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: createRows(50), onSave, height: 140 }));
	await userEvent.click(wrapper(0, 'name'));

	const input = page.getByRole('textbox', { name: 'Имя' });

	await input.fill('Прокручено');
	scroller().scrollTop = 1240;
	await frames(5);
	expect(table().querySelector('tbody tr[data-index="0"]')).not.toBeNull();
	expect(input.query()).not.toBeNull();
	await expect.element(input).toHaveValue('Прокручено');
	expect(document.activeElement).toBe(input.element());
	expect(onSave).not.toHaveBeenCalled();

	scroller().scrollTop = 0;
	await frames(5);
	await expect.element(input).toHaveFocus();
	await expect.element(input).toHaveValue('Прокручено');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ name: 'Прокручено' });
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
});

test('GE-5: Esc внутри грида в окне отменяет правку и не закрывает окно', async () => {
	const onClose = vi.fn();
	const onSave = resolvedSave();

	await render(<WindowGridExample onClose={onClose} onSave={onSave}/>);

	const dialog = page.getByRole('dialog', { name: 'Форма' });

	await expect.element(dialog).toBeVisible();
	await userEvent.click(wrapper(0, 'name'));
	const input = page.getByRole('textbox', { name: 'Имя' });

	await input.fill('Новое');
	await userEvent.keyboard('{Escape}');
	await frames();
	expect.soft(onClose).not.toHaveBeenCalled();
	expect.soft(input.query()).toBeNull();
	await expect.element(dialog).toBeVisible();
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-6: Tab ведёт в следующую строку, Shift+Tab возвращает обратно', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, columns: shortColumns }));
	await userEvent.click(wrapper(0, 'amount'));

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(amount).toHaveFocus();
	await userEvent.keyboard('{Tab}');

	const name = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(name).toHaveFocus();
	expect(name.element().closest('tr')).toBe(row(1));
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveFocus();
	expect(page.getByRole('textbox', { name: 'Сумма' }).element().closest('tr')).toBe(row(0));
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-6: Tab в последней строке таблицы уходит из таблицы и сохраняет', async () => {
	const onSave = resolvedSave();
	const rows = createRows(3);
	const last = rows.length - 1;

	await render(example({ rows, onSave, columns: shortColumns }));
	await userEvent.click(wrapper(last, 'amount'));

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(amount).toHaveFocus();
	await amount.fill('42');
	await userEvent.keyboard('{Tab}');

	const outside = page.getByRole('button', { name: 'Снаружи', exact: true });

	await expect.element(outside).toHaveFocus();
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ amount: 42 });
});

test('GE-7: изменённое видно сразу, правка во время запроса уходит вторым запросом', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Первое');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => queue.length).toBe(1);
	await frames();
	expect(cell(0, 'name').textContent).toBe('Первое');

	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Второе');
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(queue).toHaveLength(1);
	expect(cell(0, 'name').textContent).toBe('Второе');

	queue[0]?.resolve();
	await expect.poll(() => queue.length).toBe(2);
	expect(onSave.mock.calls[1]?.[0]).toEqual([
		{ key: 1, row: { ...(baseRows[0] as Row), name: 'Второе' }, patch: { name: 'Второе' }, isNew: false }
	]);

	queue[1]?.resolve();
	await frames();
});

test('GE-7: правка сгруппированной колонки показывает новое значение и не переносит строку', async () => {
	const onSave = resolvedSave();

	await render(example({
		rows: baseRows,
		onSave,
		manual: true,
		groups: [{ columnId: 'status', direction: 'asc' }]
	}));
	const structure = () => lines().map((line) => {
		const id = line.cells[columnIndex('id')]?.textContent;

		return id && /^\d+$/.test(id) ? `row:${id}` : `group:${line.textContent}`;
	});
	const before = structure();

	await userEvent.click(wrapperInRow(rowById(1), 'status'));
	await page.getByRole('combobox', { name: 'Статус' }).click();
	await page.getByRole('option', { name: 'В работе' }).click();
	await userEvent.click(page.getByRole('button', { name: 'Снаружи', exact: true }));
	await frames();

	expect(structure()).toEqual(before);
	expect(cellInRow(rowById(1), 'status').textContent).toBe('В работе');
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-8: ошибка показывает текст в title, введённое остаётся видно', async () => {
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => Promise.reject(new Error('Сервер недоступен')));

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Новое');
	await userEvent.keyboard('{Enter}');

	const edited = wrapper(0, 'name');

	await expect.poll(() => edited.getAttribute('title')).toBe('Сервер недоступен');
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(cell(0, 'name').textContent).toBe('Новое');
});

test('GE-9: новые rows посреди правки не стирают введённое и не уводят фокус', async () => {
	const onSave = resolvedSave();
	const initial = createRows(3);
	const { rerender } = await render(example({ rows: initial, onSave }));

	await userEvent.click(wrapper(0, 'name'));

	const input = page.getByRole('textbox', { name: 'Имя' });

	await input.fill('В процессе');
	await expect.element(input).toHaveFocus();

	const fresh = initial.map((item, index) => index === 0 ? { ...item, amount: 999, note: 'С сервера' } : item);

	await rerender(example({ rows: fresh, onSave }));
	await frames();
	expect(document.activeElement).toBe(input.element());
	await expect.element(input).toHaveValue('В процессе');
	expect(cell(0, 'amount').textContent).toBe('999');
	expect(cell(0, 'note').textContent).toBe('С сервера');
});

test('GE-9: обновление rows во время сохранения оставляет изменённые поля и берёт остальные с сервера', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});
	const initial = createRows(3);
	const { rerender } = await render(example({ rows: initial, onSave }));

	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Новое');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => queue.length).toBe(1);

	const fresh = initial.map((item, index) => index === 0 ? { ...item, amount: 777, note: 'Свежая заметка' } : item);

	await rerender(example({ rows: fresh, onSave }));
	await frames();
	expect(cell(0, 'name').textContent).toBe('Новое');
	expect(cell(0, 'amount').textContent).toBe('777');
	expect(cell(0, 'note').textContent).toBe('Свежая заметка');
	queue[0]?.resolve();
	await frames();
});

test('GE-10: flush закрывает ячейку, дожидается сохранения и возвращает true', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await render(example({ rows: baseRows, onSave, withFlush: true }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Новое');
	(page.getByRole('button', { name: 'Сохранить всё', exact: true }).element() as HTMLButtonElement).click();
	await expect.poll(() => queue.length).toBe(1);
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ name: 'Новое' });

	const result = page.getByLabelText('Итог сохранения');

	expect(result.element().textContent).toBe('');
	queue[0]?.resolve();
	await expect.element(result).toHaveTextContent('Сохранено');
});

test('GE-10: flush возвращает false при ошибке и оставляет изменения', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await render(example({ rows: baseRows, onSave, withFlush: true }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Ошибка');
	(page.getByRole('button', { name: 'Сохранить всё', exact: true }).element() as HTMLButtonElement).click();
	await expect.poll(() => queue.length).toBe(1);
	queue[0]?.reject(new Error('Нет связи'));
	await expect.element(page.getByLabelText('Итог сохранения')).toHaveTextContent('Не сохранено');
	await expect.poll(() => wrapper(0, 'name').getAttribute('title')).toBe('Нет связи');
	expect(cell(0, 'name').textContent).toBe('Ошибка');
});

test('GE-11: manual копит изменения и сохраняет их одним вызовом', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await render(example({ rows: baseRows, onSave, manual: true, withFlush: true }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Первое');
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(queue).toHaveLength(0);

	await userEvent.click(wrapper(1, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Второе');
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(queue).toHaveLength(0);

	await userEvent.click(page.getByRole('button', { name: 'Сохранить всё', exact: true }));
	await expect.poll(() => queue.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.map(({ key }) => key)).toEqual([1, 2]);
	expect(onSave.mock.calls[0]?.[0]?.map(({ patch }) => patch)).toEqual([{ name: 'Первое' }, { name: 'Второе' }]);
	queue[0]?.resolve();
	await expect.element(page.getByLabelText('Итог сохранения')).toHaveTextContent('Сохранено');
});

test('GE-12: add прокручивает к началу и открывает первую доступную ячейку', async () => {
	const onSave = resolvedSave();
	const rows = createRows(50);
	const newId = 51;

	await render(example({
		rows,
		onSave,
		withAdd: true,
		height: 160,
		canEdit: (row, columnId) => !(row.id === newId && columnId === 'name')
	}));
	scroller().scrollTop = 1500;
	await frames(5);
	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));
	await expect.poll(() => scroller().scrollTop).toBe(0);

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(amount).toHaveFocus();
	expect(row(0).hasAttribute('data-new')).toBe(true);
	expect(row(0).getAttribute('data-opened')).toBe('amount');
});

test('GE-12: уход внутри новой строки не сохраняет, уход наружу сохраняет один раз', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, withAdd: true }));
	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));

	const name = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(name).toHaveFocus();
	await name.fill('Новая строка');
	await userEvent.click(wrapper(0, 'amount'));
	await frames();
	expect(onSave).not.toHaveBeenCalled();
	expect(row(0).hasAttribute('data-new')).toBe(true);
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveFocus();

	await userEvent.click(page.getByRole('button', { name: 'Снаружи', exact: true }));
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await frames();
	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.calls[0]?.[0]?.[0]?.isNew).toBe(true);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toMatchObject({ name: 'Новая строка' });
});

test('GE-12: Esc убирает новую строку и не сохраняет её', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, withAdd: true }));
	const before = lines().length;

	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await frames();
	expect(lines()).toHaveLength(before);
	expect(row(0).hasAttribute('data-new')).toBe(false);
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-13: правка одной ячейки перерисовывает одну строку', async () => {
	const drawn = vi.fn<(id: number) => void>();
	const many = createRows(50);
	const countColumns: Array<GridColumn<Row>> = [
		{
			id: 'id',
			title: 'Id',
			width: 60,
			cell: ({ id }) => {
				drawn(id);

				return id;
			}
		},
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
		}
	];
	const onSave = resolvedSave();

	await render(plainExample({ rows: many, onSave, columns: countColumns, height: 2000 }));
	expect(drawn).toHaveBeenCalledTimes(50);
	drawn.mockClear();

	await userEvent.click(wrapper(0, 'name'));
	await frames();
	expect(drawn.mock.calls).toEqual([[1]]);
	drawn.mockClear();

	await page.getByRole('textbox', { name: 'Имя' }).fill('Новое');
	await frames();
	expect(drawn.mock.calls.length).toBeGreaterThan(0);
	expect(new Set(drawn.mock.calls.map(([id]) => id))).toEqual(new Set([1]));
});

test('GE-1: open из кнопки открывает окно с копией строки, а не тем же объектом', async () => {
	const source: FormRow = { id: 1, client: 'Анна', city: 'Минск', sum: 100 };

	await render(<FormCopyExample source={source}/>);
	expect(page.getByRole('dialog').query()).toBeNull();

	await userEvent.click(page.getByRole('button', { name: 'Открыть', exact: true }));

	await expect.element(page.getByRole('dialog', { name: 'Заказ 1' })).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('Анна');
	await expect.element(page.getByLabelText('Копия строки')).toHaveTextContent('копия');
});

test('GE-3: два вызова save подряд в одном обработчике сохраняют один раз, второй возвращает false', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(values: FormRow, info: RowInfo<FormRow>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await renderRowWindow({ initialRows: [formRows[0] as FormRow], onSave, doubleSave: true });
	await userEvent.dblClick(cell(0, 'client'));
	await userEvent.click(page.getByRole('button', { name: 'Сохранить дважды', exact: true }));
	await frames();
	expect(onSave).toHaveBeenCalledOnce();
	queue[0]?.resolve();
	await expect.element(page.getByLabelText('Итог двойного сохранения')).toHaveTextContent('да,нет');
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
});

test('GE-4: при открытии ячейки прежний текст выделен и первый символ его заменяет', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'name'));

	const input = page.getByRole('textbox', { name: 'Имя' });
	const control = input.element() as HTMLInputElement;

	await expect.element(input).toHaveFocus();
	expect(control.selectionStart).toBe(0);
	expect(control.selectionEnd).toBe((baseRows[0] as Row).name.length);
	await userEvent.keyboard('Н');
	await expect.element(input).toHaveValue('Н');
});

test('GE-4: в недоступной части fieldset Enter и F2 с обёртки ячейки не открывают правку', async () => {
	const onSave = resolvedSave();

	await render(
		<StrictMode>
			<fieldset disabled>
				<Example rows={baseRows} onSave={onSave}/>
			</fieldset>
		</StrictMode>
	);
	const target = wrapper(0, 'name');

	target.focus();
	expect(document.activeElement).toBe(target);
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(row(0).hasAttribute('data-opened')).toBe(false);
	await userEvent.keyboard('{F2}');
	await frames();
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(row(0).hasAttribute('data-opened')).toBe(false);
});

test('GE-5: Enter сохраняет число NumericInput', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'amount'));

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(amount).toHaveFocus();
	await amount.fill('42');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ amount: 42 });
});

test('GE-5: Esc при фокусе вне открытой ячейки не отменяет правку', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, columns: plainColumns, withAdd: true }));
	const add = page.getByRole('button', { name: 'Добавить', exact: true });

	await userEvent.click(add);
	await expect.poll(() => row(0).getAttribute('data-opened')).toBe('name');
	await expect.element(add).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await frames();
	expect(row(0).hasAttribute('data-new')).toBe(true);
	expect(row(0).getAttribute('data-opened')).toBe('name');
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-5: Enter в открытом списке DropDownList выбирает пункт и оставляет ячейку открытой', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'status'));

	const control = page.getByRole('combobox', { name: 'Статус' });

	await expect.element(control).toHaveFocus();
	await control.click();
	await expect.element(page.getByRole('listbox')).toBeVisible();
	await userEvent.keyboard('{ArrowDown}{Enter}');
	await expect.poll(() => page.getByRole('listbox').query()).toBeNull();
	await expect.element(control).toHaveTextContent('В работе');
	await expect.element(control).toHaveFocus();
	expect(row(0).getAttribute('data-opened')).toBe('status');
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-5: фокус ушёл из ячейки при открытой внутри панели, ячейка остаётся открытой', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, columns: popupColumns }));
	await userEvent.click(wrapper(0, 'name'));

	const input = page.getByRole('textbox', { name: 'Имя со списком' });

	await expect.element(input).toHaveFocus();
	await expect.element(page.getByText('Панель')).toBeVisible();
	(page.getByRole('button', { name: 'Снаружи', exact: true }).element() as HTMLButtonElement).focus();
	await frames();
	expect(input.query()).not.toBeNull();
	expect(row(0).getAttribute('data-opened')).toBe('name');
	expect(page.getByText('Панель').query()).not.toBeNull();
});

test('GE-5: Enter в поле открытой панели ячейку не закрывает', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, columns: popupInputColumns }));
	await userEvent.click(wrapper(0, 'name'));

	const input = page.getByRole('textbox', { name: 'Имя со списком' });
	const panelInput = page.getByRole('textbox', { name: 'Поле панели' });

	await expect.element(input).toHaveFocus();
	await expect.element(panelInput).toBeVisible();
	await userEvent.click(panelInput);
	await expect.element(panelInput).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(row(0).getAttribute('data-opened')).toBe('name');
	expect(input.query()).not.toBeNull();
	expect(panelInput.query()).not.toBeNull();
	expect(panelInput.element().closest('[popover]')).not.toBeNull();
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-6: Tab из NumericInput сохраняет введённое число и открывает следующую ячейку', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, columns: shortColumns }));
	await userEvent.click(wrapper(0, 'amount'));

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(amount).toHaveFocus();
	await amount.fill('42');
	await userEvent.keyboard('{Tab}');
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toHaveFocus();
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ amount: 42 });
});

test('GE-10: flush при открытой ячейке NumericInput сохраняет введённое число', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, withFlush: true }));
	await userEvent.click(wrapper(0, 'amount'));

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(amount).toHaveFocus();
	await amount.fill('42');
	(page.getByRole('button', { name: 'Сохранить всё', exact: true }).element() as HTMLButtonElement).click();
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ amount: 42 });
	await expect.element(page.getByLabelText('Итог сохранения')).toHaveTextContent('Сохранено');
});

test('GE-12: клик по ячейке без edit внутри новой строки не сохраняет строку', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave, withAdd: true }));
	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));

	const name = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(name).toHaveFocus();
	await name.fill('Новая строка');
	await userEvent.click(wrapper(0, 'amount'));
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveFocus();
	await userEvent.click(cell(0, 'id'));
	await frames();
	expect(onSave).not.toHaveBeenCalled();
	expect(row(0).hasAttribute('data-new')).toBe(true);
});

test('GE-12: Tab из последней ячейки новой строки на кнопку под гридом сохраняет строку один раз', async () => {
	const onSave = resolvedSave();

	await render(example({
		rows: baseRows,
		onSave,
		withAdd: true,
		columns: shortColumns,
		canEdit: (item) => item.id > baseRows.length
	}));
	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));

	const name = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(name).toHaveFocus();
	await name.fill('Новая строка');
	await userEvent.keyboard('{Tab}');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveFocus();
	await userEvent.keyboard('{Tab}');
	const outside = page.getByRole('button', { name: 'Снаружи', exact: true });

	await expect.element(outside).toHaveFocus();
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await frames();
	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.calls[0]?.[0]?.[0]?.isNew).toBe(true);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toMatchObject({ name: 'Новая строка' });
});

test('GE-5: NumericInput сохраняет набранное 42 после прокрутки далеко и обратно, а клик по другой ячейке сохраняет 42', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: createRows(50), onSave, height: 140 }));
	await userEvent.click(wrapper(0, 'amount'));

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await amount.fill('42');
	scroller().scrollTop = 1240;
	await frames(5);
	scroller().scrollTop = 0;
	await frames(5);
	await expect.element(amount).toHaveValue('42');
	expect(document.activeElement).toBe(amount.element());
	expect(table().querySelector('tbody tr[data-index="0"]')).not.toBeNull();

	scroller().scrollTop = 1240;
	await frames(5);
	const other = lines().find((line) => line.dataset.index !== '0') as HTMLTableRowElement;

	await userEvent.click(wrapperInRow(other, 'name'));
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ amount: 42 });
});

test('GE-12: новая строка после прокрутки колесом остаётся на месте, её сохранение после клика по другой строке одно', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: createRows(50), onSave, withAdd: true, height: 160 }));
	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));

	const name = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(name).toHaveFocus();
	await name.fill('Новая строка');
	await userEvent.wheel(page.getByRole('table', { name: 'Заказы' }), { delta: { y: 800 } });
	await expect.poll(() => scroller().scrollTop).toBeGreaterThan(0);
	await frames(5);

	const fresh = table().querySelector('tbody tr[data-index="0"]');

	expect(fresh).not.toBeNull();
	expect(fresh?.hasAttribute('data-new')).toBe(true);
	await expect.element(name).toHaveFocus();
	await expect.element(name).toHaveValue('Новая строка');

	const other = lines().find((line) => line.dataset.index !== '0') as HTMLTableRowElement;

	await userEvent.click(wrapperInRow(other, 'name'));
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await frames();
	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.calls[0]?.[0]?.[0]?.isNew).toBe(true);
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toMatchObject({ name: 'Новая строка' });
});

test('GE-10: flush во время первого запроса закрывает открытую следом ячейку и отправляет число вторым запросом', async () => {
	const queue: Deferred[] = [];
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await render(example({ rows: baseRows, onSave, withFlush: true }));
	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Первое');
	(page.getByRole('button', { name: 'Сохранить всё', exact: true }).element() as HTMLButtonElement).click();
	await expect.poll(() => queue.length).toBe(1);
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();

	await userEvent.click(wrapper(0, 'amount'));

	const amount = page.getByRole('textbox', { name: 'Сумма' });

	await expect.element(amount).toHaveFocus();
	await amount.fill('42');
	queue[0]?.resolve();
	await expect.poll(() => queue.length).toBe(2);
	await frames();
	expect(onSave.mock.calls[1]?.[0]?.[0]?.patch).toEqual({ amount: 42 });
	expect(page.getByRole('textbox', { name: 'Сумма' }).query()).toBeNull();

	queue[1]?.resolve();
	await expect.element(page.getByLabelText('Итог сохранения')).toHaveTextContent('Сохранено');
	expect(onSave).toHaveBeenCalledTimes(2);
});

test('GE-3: во время сохранения form.change ничего не меняет, после ошибки снова меняет', async () => {
	let currentForm: FormApi<FormRow> | undefined;
	const queue: Deferred[] = [];
	const onSave = vi.fn<(values: FormRow, info: RowInfo<FormRow>) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});

	await renderRowWindow({
		initialRows: [formRows[0] as FormRow],
		onSave,
		onForm: (form) => {
			currentForm = form;
		}
	});
	await userEvent.dblClick(cell(0, 'client'));

	const input = page.getByRole('textbox', { name: 'Клиент' });
	const save = page.getByRole('button', { name: 'Сохранить', exact: true });

	await input.fill('Первое');
	await userEvent.click(save);
	await expect.poll(() => queue.length).toBe(1);
	const form = currentForm;

	if (!form) {
		throw new Error('Форма не открыта');
	}

	act(() => {
		form.change({ client: 'Во время сохранения' });
	});
	await frames();
	expect(onSave.mock.calls[0]?.[0]?.client).toBe('Первое');
	queue[0]?.reject(new Error('Не сохранилось'));
	await expect.element(page.getByText('Не сохранилось')).toBeVisible();
	await expect.element(input).toHaveValue('Первое');

	await input.fill('После ошибки');
	await expect.element(input).toHaveValue('После ошибки');
	await userEvent.click(save);
	await expect.poll(() => queue.length).toBe(2);
	expect(onSave.mock.calls[1]?.[0]?.client).toBe('После ошибки');
	queue[1]?.resolve();
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
});

test('GE-14: неверная дата остаётся открытой при Enter, Tab и клике мимо, не сохраняется, потом исправляется', async () => {
	const onSave = resolvedSave();
	const rows = [baseRows[0] as Row];

	await render(example({ rows, onSave, withAdd: true, withFlush: true }));
	await userEvent.click(wrapper(0, 'date'));

	const date = page.getByRole('textbox', { name: 'Дата' });

	await expect.element(date).toHaveFocus();
	await date.fill('29.02.2025');
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(row(0).getAttribute('data-opened')).toBe('date');
	await expect.element(date).toHaveValue('29.02.2025');
	expect(date.element().parentElement?.hasAttribute('data-invalid')).toBe(true);
	expect(document.activeElement).toBe(date.element());
	expect(onSave).not.toHaveBeenCalled();

	await userEvent.keyboard('{Tab}');
	await frames();
	expect(row(0).getAttribute('data-opened')).toBe('date');
	await expect.element(date).toHaveValue('29.02.2025');
	expect(page.getByRole('textbox', { name: 'Статус' }).query()).toBeNull();
	expect(document.activeElement).toBe(date.element());
	expect(onSave).not.toHaveBeenCalled();

	await userEvent.click(wrapper(0, 'name'));
	await frames();
	expect(row(0).getAttribute('data-opened')).toBe('date');
	await expect.element(date).toHaveValue('29.02.2025');
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(onSave).not.toHaveBeenCalled();

	await userEvent.click(page.getByRole('button', { name: 'Снаружи', exact: true }));
	await frames();
	expect(row(0).getAttribute('data-opened')).toBe('date');
	await expect.element(date).toHaveValue('29.02.2025');
	expect(onSave).not.toHaveBeenCalled();

	await userEvent.click(page.getByRole('button', { name: 'Сохранить всё', exact: true }));
	await expect.element(page.getByLabelText('Итог сохранения')).toHaveTextContent('Не сохранено');
	expect(row(0).getAttribute('data-opened')).toBe('date');
	expect(onSave).not.toHaveBeenCalled();

	const before = lines().length;

	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));
	await frames();
	expect(lines()).toHaveLength(before);
	expect(table().querySelector('tbody tr[data-new]')).toBeNull();
	expect(row(0).getAttribute('data-opened')).toBe('date');

	await date.fill('15.01.2026');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await frames();
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ date: createDate(2026, 0, 15) });
	expect(page.getByRole('textbox', { name: 'Дата' }).query()).toBeNull();
	expect(row(0).hasAttribute('data-opened')).toBe(false);
});

test('GE-14: Esc с неверной датой возвращает прежнюю дату и не сохраняет', async () => {
	const onSave = resolvedSave();
	const rows = [baseRows[0] as Row];

	await render(example({ rows, onSave }));
	await userEvent.click(wrapper(0, 'date'));

	const date = page.getByRole('textbox', { name: 'Дата' });

	await date.fill('29.02.2025');
	await userEvent.keyboard('{Enter}');
	await frames();
	await userEvent.keyboard('{Escape}');
	await frames();
	expect(page.getByRole('textbox', { name: 'Дата' }).query()).toBeNull();
	expect(row(0).hasAttribute('data-opened')).toBe(false);
	expect(cell(0, 'date').textContent).toBe(showDate(rows[0]?.date ?? null));
	expect(onSave).not.toHaveBeenCalled();

	await userEvent.click(wrapper(0, 'date'));
	await expect.element(page.getByRole('textbox', { name: 'Дата' })).toHaveValue(showDate(rows[0]?.date ?? null));
});

test('GE-14: поле с неверной датой отмечено ошибкой', async () => {
	const onSave = resolvedSave();

	await render(example({ rows: baseRows, onSave }));
	await userEvent.click(wrapper(0, 'date'));

	const date = page.getByRole('textbox', { name: 'Дата' });

	await date.fill('29.02.2025');
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(date.element().closest('[data-invalid]')).not.toBeNull();
});

test('GE-12: добавленная страницей сохранённая строка не дублируется, пока Promise из onSave не завершён', async () => {
	const queue: Deferred[] = [];
	const save = vi.fn<(row: Row) => Promise<void>>(() => {
		const next = deferred();

		queue.push(next);

		return next.promise;
	});
	const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

	try {
		await render(<StrictMode><SavedRowExample initialRows={baseRows} onSave={save}/></StrictMode>);
		await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));

		const name = page.getByRole('textbox', { name: 'Имя' });

		await expect.element(name).toHaveFocus();
		await name.fill('Сохранённая');
		await userEvent.click(page.getByRole('button', { name: 'Снаружи', exact: true }));
		await expect.poll(() => queue.length).toBe(1);
		await expect.poll(() => lines().length).toBe(baseRows.length + 1);

		const savedRows = () => lines().filter((line) => line.textContent.includes('Сохранённая'));

		expect(savedRows()).toHaveLength(1);
		expect(consoleError.mock.calls.filter(([message]) => String(message).includes('same key'))).toEqual([]);

		queue[0]?.resolve();
		await frames();
		await expect.poll(() => savedRows()).toHaveLength(1);
		expect(lines()).toHaveLength(baseRows.length + 1);
		expect(consoleError.mock.calls.filter(([message]) => String(message).includes('same key'))).toEqual([]);
	}
	finally {
		consoleError.mockRestore();
	}
});

test('GE-6: Tab с кнопки до грида приводит в ячейку, следующий уводит из таблицы, Enter открывает и возвращает фокус', async () => {
	const onSave = resolvedSave();
	const before = page.getByRole('button', { name: 'Добавить', exact: true });
	const after = page.getByRole('button', { name: 'Снаружи', exact: true });
	const stops = () => [...table().querySelectorAll<HTMLElement>('[data-edit-cell][tabindex="0"]')];

	await render(example({ rows: createRows(50), onSave, withAdd: true, height: 140 }));
	await frames(3);
	expect(stops()).toHaveLength(1);
	expect(stops()[0]).toBe(wrapper(0, 'name'));

	before.element().focus();
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(wrapper(0, 'name'));
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(after.element());
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	expect(document.activeElement).toBe(wrapper(0, 'name'));

	await userEvent.keyboard('{Enter}');

	const name = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(name).toHaveFocus();
	await frames();
	expect(stops()).toHaveLength(0);
	await name.fill('Новое');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await frames();
	expect(stops()).toHaveLength(1);
	expect(stops()[0]).toBe(wrapper(0, 'name'));
	expect(document.activeElement).toBe(wrapper(0, 'name'));

	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(after.element());
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	expect(document.activeElement).toBe(wrapper(0, 'name'));

	scroller().scrollTop = 1240;
	await frames(5);
	expect(table().querySelector('tbody tr[data-index="0"]')).toBeNull();
	expect(stops()).toHaveLength(1);
});

test('GE-15: canEdit запретил строку, пока ячейка открыта: ячейка закрылась и набранное ушло один раз', async () => {
	const onSave = resolvedSave();
	const { rerender } = await render(example({ rows: baseRows, onSave, canEdit: () => true }));

	await userEvent.click(wrapper(0, 'name'));

	const name = page.getByRole('textbox', { name: 'Имя' });

	await expect.element(name).toHaveFocus();
	await name.fill('Запрещено');
	await rerender(example({ rows: baseRows, onSave, canEdit: (item) => item.id !== 1 }));
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	await frames();
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
	expect(row(0).hasAttribute('data-opened')).toBe(false);
	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ name: 'Запрещено' });
});

test('GE-15: запретили строку с неверной датой в ячейке: ячейка закрылась, дата прежняя', async () => {
	const onSave = resolvedSave();
	const { rerender } = await render(example({ rows: baseRows, onSave, canEdit: () => true }));

	await userEvent.click(wrapper(0, 'date'));
	await page.getByRole('textbox', { name: 'Дата' }).fill('29.02.2025');
	await userEvent.keyboard('{Enter}');
	await rerender(example({ rows: baseRows, onSave, canEdit: () => false }));
	await expect.poll(() => page.getByRole('textbox', { name: 'Дата' }).query()).toBeNull();
	expect(cell(0, 'date').textContent).toBe(showDate(baseRows[0]?.date ?? null));
	expect(onSave).not.toHaveBeenCalled();
});

test('GE-5: грид убрали с открытой ячейкой: введённое сохраняется', async () => {
	const onSave = resolvedSave();
	const { rerender } = await render(example({ rows: baseRows, onSave }));

	await userEvent.click(wrapper(0, 'name'));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Ушли');
	await rerender(<p>Другая страница</p>);
	await frames();
	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.calls[0]?.[0]?.[0]?.patch).toEqual({ name: 'Ушли' });
});

test('GE-12: грид убрали с новой строкой: она сохраняется один раз', async () => {
	const onSave = resolvedSave();
	const { rerender } = await render(example({ rows: baseRows, onSave, withAdd: true }));

	await userEvent.click(page.getByRole('button', { name: 'Добавить', exact: true }));
	await page.getByRole('textbox', { name: 'Имя' }).fill('Новая');
	await rerender(<p>Другая страница</p>);
	await frames();
	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.calls[0]?.[0]?.[0]).toMatchObject({ isNew: true, row: { name: 'Новая' } });
});

test('GE-6: Tab возвращает в ту ячейку, где были в последний раз', async () => {
	await render(
		<>
			<button type='button'>До</button>
			{example({ rows: baseRows, onSave: resolvedSave() })}
		</>
	);
	await userEvent.click(wrapper(2, 'amount'));
	await userEvent.keyboard('{Escape}');
	await frames();
	(page.getByRole('button', { name: 'До' }).element() as HTMLElement).focus();
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(wrapper(2, 'amount'));
});

test('GE-6: Tab из строки, которую прокрутили за край, ведёт в соседнюю, а не в первую на экране', async () => {
	await render(example({ rows: createRows(300), onSave: resolvedSave(), columns: shortColumns, height: 200 }));
	await userEvent.click(wrapper(0, 'amount'));
	scroller().scrollTop = 4000;
	await frames(5);
	await userEvent.keyboard('{Tab}');
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toHaveValue('Строка 2');
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toHaveFocus();

	scroller().scrollTop = 4000;
	await frames(5);
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveValue('100');
});

test('GE-6: дальше только запрещённые строки: Tab уводит из таблицы', async () => {
	await render(example({
		rows: createRows(300),
		onSave: resolvedSave(),
		columns: shortColumns,
		height: 200,
		canEdit: ({ id }) => id === 1
	}));
	await userEvent.click(wrapper(0, 'amount'));
	await userEvent.keyboard('{Tab}');
	await expect.element(page.getByRole('button', { name: 'Снаружи' })).toHaveFocus();
	expect(row(0).hasAttribute('data-opened')).toBe(false);
});

test('GE-6: до следующей разрешённой строки далеко: Tab ведёт в неё, Shift+Tab обратно, шапка её не закрывает', async () => {
	await render(example({
		rows: createRows(300),
		onSave: resolvedSave(),
		columns: shortColumns,
		height: 200,
		canEdit: ({ id }) => id % 100 === 1
	}));
	await userEvent.click(wrapper(0, 'amount'));
	await userEvent.keyboard('{Tab}');
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toHaveValue('Строка 101');
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toHaveFocus();
	await frames(5);

	const isShown = () => {
		const { top, bottom } = (document.activeElement as HTMLElement).getBoundingClientRect();

		return top >= headBottom() - 1 && bottom <= scroller().getBoundingClientRect().bottom + 1;
	};

	expect(isShown()).toBe(true);
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveValue('100');
	await frames(5);
	expect(isShown()).toBe(true);
});

test('GE-6: Shift+Tab в строку под шапкой прокручивает её на вид', async () => {
	await render(example({ rows: createRows(300), onSave: resolvedSave(), columns: shortColumns, height: 200 }));
	scroller().scrollTop = 3100;
	await frames(5);

	const line = lines().find((other) => other.getBoundingClientRect().top >= headBottom() - 1) as HTMLTableRowElement;

	await userEvent.click(wrapperInRow(line, 'name'));
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	await frames(5);

	const rect = (document.activeElement as HTMLElement).getBoundingClientRect();

	expect(rect.top).toBeGreaterThanOrEqual(headBottom() - 1);
});

test('GE-6: ячейку, которую закрыла закреплённая колонка, Shift+Tab прокручивает на вид', async () => {
	const wide = shortColumns.map((column) => column.id === 'id' ? { ...column, pinned: true } : { ...column, width: 500 });

	await render(example({ rows: baseRows, onSave: resolvedSave(), columns: wide }));
	await userEvent.click(wrapper(0, 'amount'));
	scroller().scrollLeft = 2000;
	await frames();
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	await frames();
	expect(cell(0, 'name').getBoundingClientRect().left).toBeGreaterThanOrEqual(cell(0, 'id').getBoundingClientRect().right - 1);
});

test('GE-6: Tab переходит через заголовок группы', async () => {
	// у строк data-index идёт вместе с заголовками: заголовок, строки 1 и 4, заголовок, строка 2
	const isRow = ({ id }: Row) => {
		if (typeof id !== 'number') {
			throw new Error('Не строка данных');
		}

		return true;
	};

	await render(example({
		rows: baseRows,
		onSave: resolvedSave(),
		columns: columns.filter(({ id }) => ['id', 'name', 'amount', 'status'].includes(id)),
		groups: [{ columnId: 'status', direction: 'asc' }],
		canEdit: (item, columnId) => isRow(item) && columnId === 'name'
	}));

	const names: string[] = [];

	await userEvent.click(table().querySelector('[data-edit-cell]') as HTMLElement);

	for (let index = 0; index < baseRows.length; index++) {
		names.push((document.activeElement as HTMLInputElement).value);
		await userEvent.keyboard('{Tab}');
		await frames();
	}

	expect([...names].sort()).toEqual(baseRows.map(({ name }) => name));
	expect(page.getByRole('textbox', { name: 'Имя' }).query()).toBeNull();
});

test('GE-16: у контрола в ячейке отступы по бокам, нажатие на отступ не уводит фокус', async () => {
	await render(example({ rows: baseRows, onSave: resolvedSave() }));

	for (const columnId of ['name', 'amount', 'date', 'status', 'note']) {
		await userEvent.click(wrapper(0, columnId));
		await frames(2);

		const outer = wrapper(0, columnId).getBoundingClientRect();
		const inner = (wrapper(0, columnId).firstElementChild as HTMLElement).getBoundingClientRect();

		expect(Math.round(inner.left - outer.left)).toBe(6);
		expect(Math.round(outer.right - inner.right)).toBe(6);

		const focused = document.activeElement;

		await userEvent.click(wrapper(0, columnId), { position: { x: 2, y: 10 } });
		expect(document.activeElement).toBe(focused);
		expect(focused).not.toBe(wrapper(0, columnId));
		await userEvent.keyboard('{Escape}');
		await frames(2);
	}
});

test('GE-6: в строке выше грида Tab показывает сам контрол, а не верх строки', async () => {
	const tall = baseRows.map((item) => item.id === 1 ? { ...item, note: 'Слово '.repeat(600) } : item);

	await render(example({ rows: tall, onSave: resolvedSave(), height: 200 }));
	expect(row(0).getBoundingClientRect().height).toBeGreaterThan(500);

	// к полю посередине строки прокручиваем сами: дальше прокрутка на гриде
	scroller().scrollTop = row(0).getBoundingClientRect().height / 2 - 60;
	await frames();
	await userEvent.click(wrapper(0, 'name'), { position: { x: 20, y: 10 } });
	await userEvent.keyboard('{Tab}');
	await frames(5);

	const { top, bottom } = (document.activeElement as HTMLElement).getBoundingClientRect();

	await expect.element(page.getByRole('textbox', { name: 'Сумма' })).toHaveFocus();
	expect(top).toBeGreaterThanOrEqual(headBottom() - 1);
	expect(bottom).toBeLessThanOrEqual(scroller().getBoundingClientRect().bottom + 1);
});
