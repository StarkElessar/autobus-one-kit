import '#styles/tokens.css';

import { type ReactNode, StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Menu } from '#components/menu';
import { applyTheme } from '#storybook/themes';

import {
	Grid,
	type GridColumn,
	type GridQuery,
	type GridSort,
	type RowKey,
	SortDirection,
	useGridCellEditing,
	useGridColumnMenu,
	useGridColumns,
	useGridGrouping,
	useGridRowDrag,
	useGridRowMenu,
	useGridSelection
} from '../index';

interface Row {
	id: number;
	name: string;
	city: string;
	note: string;
}

const rows: Row[] = Array.from({ length: 5 }, (_, index) => ({
	id: index + 1,
	name: `Строка ${String(index + 1)}`,
	city: index < 2 ? 'Минск' : index < 4 ? 'Казань' : 'Тула',
	note: `Заметка ${String(index + 1)}`
}));

const columns: Array<GridColumn<Row>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{ id: 'name', title: 'Имя', width: 140, cell: ({ name }) => name },
	{
		id: 'actions',
		title: 'Действия',
		width: 180,
		cell: ({ id }) => (
			<>
				<a
					href={`#row-${String(id)}`}
					onClick={(event) => {
						event.preventDefault();
					}}
				>
					Открыть
				</a>
				{' '}
				<button type='button' onClick={() => undefined}>Нажать</button>
			</>
		)
	},
	{ id: 'city', title: 'Город', cell: ({ city }) => city, groupValue: ({ city }) => city },
	{ id: 'note', title: 'Заметка', cell: ({ note }) => note }
];

const drawn = vi.fn();
const countColumns: Array<GridColumn<Row>> = [
	{
		id: 'id', title: 'Id', width: 60, cell: ({ id }) => {
			drawn(id);

			return id;
		}
	},
	{ id: 'name', title: 'Имя', cell: ({ name }) => name }
];

const innerColumns: Array<GridColumn<Row>> = [
	{ id: 'name', title: 'Имя', cell: ({ name }) => name }
];
const nestedColumns: Array<GridColumn<Row>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{
		id: 'name',
		title: 'Имя',
		cell: (row) => (
			<Grid
				aria-label='Внутренний'
				columns={innerColumns}
				rows={[row]}
				getRowKey={getRowKey}
				height='content'
			/>
		)
	}
];

const getRowKey = ({ id }: Row) => id;
const byCity: GridSort = { columnId: 'city', direction: SortDirection.Asc };

const defaultRowMenuItems = (row: Row) => (
	<>
		<Menu.Item>Открыть {row.name}</Menu.Item>
		<Menu.Item>Удалить {row.name}</Menu.Item>
	</>
);

interface ExampleProps {
	given?: readonly Row[];
	multiple?: boolean;
	keep?: boolean;
	loading?: boolean;
	selectedKeys?: readonly RowKey[];
	onSelectedKeysChange?: (keys: readonly RowKey[]) => void;
	groups?: readonly GridSort[];
	selectionFirst?: boolean;
	columns?: Array<GridColumn<Row>>;
	withMenu?: boolean;
	rowMenu?: boolean;
	rowItems?: (row: Row) => ReactNode;
	width?: number;
	height?: number;
}

function Example({
	given = rows,
	multiple,
	keep,
	loading,
	selectedKeys,
	onSelectedKeysChange,
	groups,
	selectionFirst = false,
	columns: givenColumns = columns,
	withMenu = false,
	rowMenu = false,
	rowItems,
	width = 600,
	height = 300
}: ExampleProps) {
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20, groups });
	const selection = useGridSelection<Row>({
		getRowKey,
		multiple,
		keep,
		selectedKeys,
		onSelectedKeysChange
	});
	const grouping = useGridGrouping<Row>({ query, onQueryChange: setQuery });
	const gridColumns = useGridColumns<Row>();
	const menu = useGridColumnMenu<Row>([selection, gridColumns]);
	const rowMenuFeature = useGridRowMenu<Row>({
		getRowKey,
		items: rowItems ?? defaultRowMenuItems,
		'aria-label': 'Действия со строкой'
	});
	const groupFeature = groups ? grouping : undefined;
	const features = selectionFirst
		? [selection, ...groupFeature ? [groupFeature] : [], ...withMenu ? [gridColumns, menu] : [], ...rowMenu ? [rowMenuFeature] : []]
		: [...groupFeature ? [groupFeature] : [], selection, ...withMenu ? [gridColumns, menu] : [], ...rowMenu ? [rowMenuFeature] : []];

	return (
		<div style={{ inlineSize: width }}>
			<Grid
				aria-label='Заказы'
				columns={givenColumns}
				rows={given}
				getRowKey={getRowKey}
				height={height}
				loading={loading}
				features={features}
			/>
		</div>
	);
}

const example = (props: ExampleProps = {}) => <StrictMode><Example {...props}/></StrictMode>;

interface DragExampleProps {
	initial?: readonly Row[];
	given?: readonly Row[];
	onReorder?: (rows: readonly Row[], moved: Row) => void;
	multiple?: boolean;
	groups?: readonly GridSort[];
	columns?: Array<GridColumn<Row>>;
	width?: number;
	height?: number;
	onSelectedKeysChange?: (keys: readonly RowKey[]) => void;
}

function DragExample({
	initial = rows,
	given,
	onReorder,
	multiple = false,
	groups,
	columns: givenColumns = columns,
	width = 600,
	height = 300,
	onSelectedKeysChange
}: DragExampleProps) {
	const [own, setOwn] = useState<readonly Row[]>(initial);
	const current = given ?? own;
	const [query, setQuery] = useState<GridQuery>({ page: 1, pageSize: 20, groups });
	const selection = useGridSelection<Row>({ getRowKey, multiple, onSelectedKeysChange });
	const grouping = useGridGrouping<Row>({ query, onQueryChange: setQuery });
	const drag = useGridRowDrag<Row>({
		rows: current,
		getRowKey,
		onReorder: (next, moved) => {
			onReorder?.(next, moved);

			if (given === undefined) {
				setOwn([...next]);
			}
		}
	});
	const features = [
		...groups ? [grouping] : [],
		selection,
		drag
	];

	return (
		<div style={{ inlineSize: width }}>
			<Grid
				aria-label='Заказы'
				columns={givenColumns}
				rows={current}
				getRowKey={getRowKey}
				height={height}
				features={features}
			/>
		</div>
	);
}

interface EditingDragProps {
	onReorder: (rows: readonly Row[], moved: Row) => void;
}

function EditingDragExample({
	onReorder
}: EditingDragProps) {
	const editing = useGridCellEditing<Row>({
		rows,
		getRowKey,
		onSave: () => Promise.resolve()
	});
	const drag = useGridRowDrag<Row>({ rows, getRowKey, onReorder });

	return (
		<div style={{ display: 'grid', gap: 8, inlineSize: 600 }}>
			<button
				type='button'
				style={{ justifySelf: 'start' }}
				onClick={() => {
					editing.add({ id: 6, name: 'Новая строка', city: 'Минск', note: '' });
				}}
			>
				Добавить
			</button>
			<Grid
				aria-label='Заказы'
				columns={columns}
				rows={rows}
				getRowKey={getRowKey}
				height={300}
				features={[editing.feature, drag]}
			/>
		</div>
	);
}

interface EditingRowsProps {
	initial?: readonly Row[];
	multiple?: boolean;
	rowMenu?: boolean;
	onSelectedKeysChange?: (keys: readonly RowKey[]) => void;
}

function EditingRowsExample({
	initial = rows,
	multiple = false,
	rowMenu = false,
	onSelectedKeysChange
}: EditingRowsProps) {
	const [own, setOwn] = useState<readonly Row[]>(initial);
	const selection = useGridSelection<Row>({ getRowKey, multiple, onSelectedKeysChange });
	const rowMenuFeature = useGridRowMenu<Row>({
		getRowKey,
		items: defaultRowMenuItems,
		'aria-label': 'Действия со строкой'
	});
	const editing = useGridCellEditing<Row>({
		rows: own,
		getRowKey,
		onSave: (changes) => {
			const saved = changes[0]?.row;

			if (saved) {
				setOwn((previous) => [...previous, saved]);
			}

			return Promise.resolve();
		}
	});
	const features = [selection, editing.feature, ...rowMenu ? [rowMenuFeature] : []];
	const newId = Math.max(0, ...own.map(({ id }) => id)) + 1;

	return (
		<div style={{ display: 'grid', gap: 8, inlineSize: 600 }}>
			<button
				type='button'
				style={{ justifySelf: 'start' }}
				onClick={() => {
					editing.add({ id: newId, name: 'Новая строка', city: 'Минск', note: '' });
				}}
			>
				Добавить
			</button>
			<Grid aria-label='Заказы' columns={columns} rows={own} getRowKey={getRowKey} height={300} features={features}/>
			<button type='button' style={{ justifySelf: 'start' }}>Снаружи</button>
		</div>
	);
}

const table = () => page.getByRole('table', { name: 'Заказы' }).element() as HTMLTableElement;
const lines = () => [...table().querySelectorAll('tbody tr[data-index]')] as HTMLTableRowElement[];
const row = (index: number) => lines()[index] as HTMLTableRowElement;
const columnIndex = (id: string) => [...(table().tHead?.rows[0]?.cells ?? [])]
	.findIndex((cell) => cell.dataset.column === id);
const cell = (rowIndex: number, columnId: string) => row(rowIndex).cells[columnIndex(columnId)] as HTMLElement;
const isSelected = (rowIndex: number) => row(rowIndex).hasAttribute('data-selected');
const rowChecks = () => page.getByRole('checkbox', { name: 'Выбрать строку' });
const selectAll = () => page.getByRole('checkbox', { name: 'Выбрать все строки' });
const selectionBar = () => page.getByRole('group', { name: 'Выбор строк' });
const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};
const rectOf = (element: Element) => element.getBoundingClientRect();
const centerOf = (element: Element) => {
	const { left, top, width, height } = rectOf(element);

	return { clientX: left + width / 2, clientY: top + height / 2 };
};
const pointOnRow = (rowIndex: number, part: 'top' | 'bottom') => {
	const rect = rectOf(cell(rowIndex, 'name'));

	return {
		clientX: rect.left + rect.width / 2,
		clientY: part === 'top' ? rect.top + rect.height * 0.25 : rect.top + rect.height * 0.75
	};
};
const pointerAt = (target: EventTarget, type: string, init: PointerEventInit = {}) =>
	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		button: 0,
		buttons: 1,
		pointerType: 'mouse',
		...init
	}));
const dragGhost = () => document.querySelector('[popover="manual"]:popover-open');
const dragTo = async (from: Element, to: { clientX: number; clientY: number }) => {
	const start = centerOf(from);

	pointerAt(from, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', to);
	await frames();
};
const dropDrag = async (from: Element) => {
	pointerAt(window, 'pointerup');
	from.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();
};
const rightClickAt = (target: Element, x: number, y: number) => {
	const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y });

	target.dispatchEvent(event);

	return event;
};
const menuCorner = () => {
	const popup = page.getByRole('menu').element().parentElement;
	const { left, top } = popup?.getBoundingClientRect() ?? new DOMRect();

	return [left, top];
};
const menuItem = (name: string) => page.getByRole('menuitem', { name, exact: true });

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('GS-1: клик выделяет одну строку, правая кнопка тоже, повтор ничего не меняет', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ onSelectedKeysChange: onChange }));
	await userEvent.click(cell(0, 'name'));
	expect(isSelected(0)).toBe(true);
	expect(row(0).getAttribute('aria-current')).toBe('true');
	expect(onChange).toHaveBeenLastCalledWith([1]);
	expect(onChange).toHaveBeenCalledTimes(1);

	await userEvent.click(cell(1, 'name'));
	expect([isSelected(0), isSelected(1)]).toEqual([false, true]);
	expect(onChange).toHaveBeenLastCalledWith([2]);
	expect(onChange).toHaveBeenCalledTimes(2);

	await userEvent.click(cell(1, 'name'));
	expect(onChange).toHaveBeenCalledTimes(2);

	await userEvent.click(cell(2, 'name'), { button: 'right' });
	expect([isSelected(1), isSelected(2)]).toEqual([false, true]);
	expect(onChange).toHaveBeenLastCalledWith([3]);
	expect(onChange).toHaveBeenCalledTimes(3);
});

test('GS-2: клик и флажок переключают один раз, ссылка и кнопка не трогают выбор', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ multiple: true, onSelectedKeysChange: onChange }));
	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenLastCalledWith([1]);
	expect(onChange).toHaveBeenCalledTimes(1);
	expect(isSelected(0)).toBe(true);

	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenLastCalledWith([]);
	expect(onChange).toHaveBeenCalledTimes(2);
	expect(isSelected(0)).toBe(false);

	onChange.mockClear();
	await userEvent.click(page.getByRole('link', { name: 'Открыть' }).first());
	await userEvent.click(page.getByRole('button', { name: 'Нажать' }).first());
	expect(onChange).not.toHaveBeenCalled();

	await rowChecks().nth(1).click();
	expect(onChange).toHaveBeenLastCalledWith([2]);
	expect(onChange).toHaveBeenCalledTimes(1);
	expect(isSelected(1)).toBe(true);

	await rowChecks().nth(1).click();
	expect(onChange).toHaveBeenLastCalledWith([]);
	expect(onChange).toHaveBeenCalledTimes(2);
	expect(isSelected(1)).toBe(false);
});

test('GS-3: флажок шапки отмечает все строки и снимает их, без строк недоступен', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();
	const { rerender } = await render(example({ multiple: true, given: rows.slice(0, 3), onSelectedKeysChange: onChange }));

	await selectAll().click();
	expect(onChange).toHaveBeenLastCalledWith([1, 2, 3]);
	expect([isSelected(0), isSelected(1), isSelected(2)]).toEqual([true, true, true]);
	await expect.element(selectAll()).toBeChecked();

	await selectAll().click();
	expect(onChange).toHaveBeenLastCalledWith([]);
	expect([isSelected(0), isSelected(1), isSelected(2)]).toEqual([false, false, false]);
	await expect.element(selectAll()).not.toBeChecked();

	await rerender(example({ multiple: true, given: [], onSelectedKeysChange: onChange }));
	await expect.element(selectAll()).toBeDisabled();
});

for (const selectionFirst of [false, true]) {
	test(`GS-3: шапка при свёрнутой группе отмечает все строки, выбор ${selectionFirst ? 'раньше' : 'позже'} группировки`, async () => {
		const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

		await render(example({
			multiple: true,
			groups: [byCity],
			selectionFirst,
			onSelectedKeysChange: onChange
		}));
		expect([...table().tHead?.rows[0]?.cells ?? []].map((head) => head.dataset.column).slice(0, 2))
			.toEqual(['$group-0', '$select']);
		expect(lines()).toHaveLength(8);

		await page.getByRole('button', { name: 'Свернуть группу' }).first().click();
		expect(lines()).toHaveLength(6);
		await selectAll().click();
		expect(onChange).toHaveBeenLastCalledWith([1, 2, 3, 4, 5]);
		await expect.element(selectAll()).toBeChecked();
	});
}

test('GS-4: выделенный текст не меняет отметку при multiple', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ multiple: true, onSelectedKeysChange: onChange }));
	const cellElement = cell(0, 'name');

	document.getSelection()?.selectAllChildren(cellElement);
	cellElement.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
	await frames();
	expect(onChange).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);
	document.getSelection()?.removeAllRanges();
});

test('GS-4: выделенный текст не выделяет строку и без multiple', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ onSelectedKeysChange: onChange }));
	const cellElement = cell(0, 'name');

	document.getSelection()?.selectAllChildren(cellElement);
	cellElement.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
	await frames();
	expect(onChange).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);
	document.getSelection()?.removeAllRanges();
});

test('GS-4: текст, выделенный в другом месте страницы, не мешает выделить строку, которую можно нести', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(
		<>
			<p>Выделенный текст над таблицей</p>
			<DragExample onSelectedKeysChange={onChange}/>
		</>
	);
	document.getSelection()?.selectAllChildren(page.getByText('Выделенный текст над таблицей').element());
	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenCalledExactlyOnceWith([1]);
	document.getSelection()?.removeAllRanges();
});

test('GS-4: двойной клик возвращает выбор к исходному', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ multiple: true, onSelectedKeysChange: onChange }));
	await userEvent.dblClick(cell(0, 'name'));
	await frames();
	expect(isSelected(0)).toBe(false);
	expect(onChange).toHaveBeenLastCalledWith([]);
	expect(onChange).toHaveBeenCalledTimes(2);
});

test('GS-5: выбор хранится по ключу при обновлении объектов', async () => {
	const { rerender } = await render(example({ multiple: true, given: rows }));

	await userEvent.click(cell(0, 'name'));
	expect(isSelected(0)).toBe(true);

	await rerender(example({
		multiple: true,
		given: rows.map((item) => ({ ...item, name: `${item.name}!` }))
	}));
	expect(isSelected(0)).toBe(true);
	expect(cell(0, 'name').textContent).toBe('Строка 1!');
});

test('GS-5: исчезнувшая строка уходит после загрузки, но не во время неё', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();
	const { rerender } = await render(example({
		multiple: true,
		given: rows.slice(0, 3),
		onSelectedKeysChange: onChange
	}));

	await rowChecks().nth(0).click();
	await rowChecks().nth(1).click();
	expect(onChange).toHaveBeenLastCalledWith([1, 2]);
	onChange.mockClear();

	const next = example({ multiple: true, given: rows.slice(0, 1), loading: true, onSelectedKeysChange: onChange });

	await rerender(next);
	await frames();
	expect(onChange).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(true);

	await rerender(example({ multiple: true, given: rows.slice(0, 1), loading: false, onSelectedKeysChange: onChange }));
	await frames();
	expect(onChange).toHaveBeenCalledExactlyOnceWith([1]);
	expect(isSelected(0)).toBe(true);
});

test('GS-5: страница, не принявшая изменение, получает его один раз', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();
	const { rerender } = await render(example({
		multiple: true,
		given: rows.slice(0, 2),
		selectedKeys: [1, 2],
		onSelectedKeysChange: onChange
	}));

	await frames();
	expect(onChange).not.toHaveBeenCalled();

	const next = (given: readonly Row[]) => example({
		multiple: true,
		given,
		selectedKeys: [1, 2],
		onSelectedKeysChange: onChange
	});

	await rerender(next(rows.slice(0, 1)));
	await frames();
	expect(onChange).toHaveBeenCalledExactlyOnceWith([1]);

	await rerender(next(rows.slice(0, 1)));
	await frames();
	expect(onChange).toHaveBeenCalledOnce();
});

test('GS-6: keep помнит ключи чужой страницы, «Снять» очищает выбор', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();
	const { rerender } = await render(example({
		multiple: true,
		keep: true,
		given: rows.slice(0, 2),
		onSelectedKeysChange: onChange
	}));

	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenLastCalledWith([1]);
	expect(selectionBar().element().textContent).toContain('Выбрано: 1');

	await rerender(example({
		multiple: true,
		keep: true,
		given: rows.slice(2, 4),
		onSelectedKeysChange: onChange
	}));
	expect(onChange).toHaveBeenLastCalledWith([1]);
	expect(selectionBar().element().textContent).toContain('Выбрано: 1');

	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenLastCalledWith([1, 3]);
	expect(selectionBar().element().textContent).toContain('Выбрано: 2');

	await page.getByRole('button', { name: 'Снять', exact: true }).click();
	expect(onChange).toHaveBeenLastCalledWith([]);
	expect(selectionBar().element().textContent).toContain('Выбрано: 0');
	await expect.element(selectionBar()).toBeInTheDocument();
	await expect.element(page.getByRole('button', { name: 'Снять', exact: true })).toBeDisabled();
});

test('GS-7: отметка одной строки перерисовывает только её ячейки', async () => {
	const many = Array.from({ length: 50 }, (_, index): Row => ({
		id: index + 1,
		name: `Строка ${String(index + 1)}`,
		city: 'Минск',
		note: ''
	}));

	// без StrictMode: он нарочно рисует каждый компонент дважды и считает вызовы неточно
	await render(<Example multiple given={many} columns={countColumns} height={2000}/>);
	expect(drawn).toHaveBeenCalledTimes(50);
	drawn.mockClear();

	await userEvent.click(cell(0, 'name'));
	await frames();
	expect(drawn.mock.calls).toEqual([[1]]);

	drawn.mockClear();
	await userEvent.click(cell(1, 'name'));
	await frames();
	expect(drawn.mock.calls).toEqual([[2]]);
});

test('GS-8: колонка с флажками первая после отступов, закреплена, шириной 40 и без меню', async () => {
	await render(example({
		multiple: true,
		groups: [byCity],
		withMenu: true
	}));
	await frames();
	const heads = [...table().tHead?.rows[0]?.cells ?? []];

	expect(heads.map((head) => head.dataset.column).slice(0, 3)).toEqual(['$group-0', '$select', 'id']);

	const selectHead = heads.find((head) => head.dataset.column === '$select') as HTMLElement;

	expect(selectHead.hasAttribute('data-pinned')).toBe(true);
	expect(selectHead.getBoundingClientRect().width).toBeCloseTo(40, 0);
	expect(selectHead.querySelector('button')).toBeNull();

	await page.getByRole('button', { name: 'Меню столбца: Id' }).click();
	await page.getByRole('menuitem', { name: 'Столбцы', exact: true }).click();
	const names = page.getByRole('menuitemcheckbox').elements().map(({ textContent }) => textContent);

	expect(names).toEqual(['Id', 'Имя', 'Действия', 'Город', 'Заметка']);
});

test('GS-9: правая кнопка при multiple не меняет отметки', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ multiple: true, onSelectedKeysChange: onChange }));
	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenLastCalledWith([1]);
	onChange.mockClear();

	await userEvent.click(cell(1, 'name'), { button: 'right' });
	await frames();
	expect(onChange).not.toHaveBeenCalled();
	expect([isSelected(0), isSelected(1)]).toEqual([true, false]);
});

test('GS-14: в недоступной части строки не отмечаются', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(
		<StrictMode>
			<fieldset disabled>
				<Example multiple onSelectedKeysChange={onChange}/>
			</fieldset>
		</StrictMode>
	);
	await userEvent.click(cell(0, 'name'));
	expect(onChange).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);
	expect(rowChecks().nth(0).element().matches(':disabled')).toBe(true);

	const cellElement = cell(0, 'name');

	cellElement.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
	await frames();
	expect(onChange).not.toHaveBeenCalled();
});

test('GS-14: в недоступной части одна строка тоже не выделяется', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(
		<StrictMode>
			<fieldset disabled>
				<Example onSelectedKeysChange={onChange}/>
			</fieldset>
		</StrictMode>
	);
	await userEvent.click(cell(0, 'name'));
	expect(onChange).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);
});

test('GS-1: вложенный грид в выбранной строке не окрашивается', async () => {
	await render(example({ columns: nestedColumns, given: rows.slice(0, 2), width: 400 }));

	await userEvent.click(cell(0, 'id'));
	const outerCell = cell(0, 'id');
	const normalCell = cell(1, 'id');
	const innerTable = page.getByRole('table', { name: 'Внутренний' }).first().element();
	const innerCell = innerTable.querySelector('tbody td') as HTMLElement;
	const surface = getComputedStyle(normalCell).backgroundColor;

	expect(getComputedStyle(outerCell).backgroundColor).not.toBe(surface);
	expect(getComputedStyle(innerCell).backgroundColor).toBe(surface);
});

test('GS-10: правая кнопка открывает меню у курсора', async () => {
	await render(example({ rowMenu: true }));

	const event = rightClickAt(cell(1, 'name'), 120, 80);

	expect(event.defaultPrevented).toBe(true);
	await expect.element(menuItem('Открыть Строка 2')).toBeVisible();
	expect(menuItem('Удалить Строка 2').elements()).toHaveLength(1);
	await expect.poll(menuCorner).toEqual([120, 80]);
});

test('GS-10: второй правый клик переносит меню на другую строку', async () => {
	await render(example({ rowMenu: true }));

	rightClickAt(cell(0, 'name'), 40, 60);
	await expect.element(menuItem('Открыть Строка 1')).toBeVisible();
	expect(row(0).hasAttribute('data-menu')).toBe(true);

	rightClickAt(cell(4, 'name'), 150, 220);
	await expect.element(menuItem('Открыть Строка 5')).toBeVisible();
	await expect.poll(menuCorner).toEqual([150, 220]);
	expect(page.getByRole('menu').elements()).toHaveLength(1);
	expect(menuItem('Открыть Строка 1').query()).toBeNull();
	expect([row(0).hasAttribute('data-menu'), row(4).hasAttribute('data-menu')]).toEqual([false, true]);
});

test('GS-9: строка под меню выделена, отметки multiple не меняются', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ multiple: true, rowMenu: true, onSelectedKeysChange: onChange }));
	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenLastCalledWith([1]);
	onChange.mockClear();

	await userEvent.click(cell(1, 'name'), { button: 'right' });
	await expect.element(menuItem('Открыть Строка 2')).toBeVisible();
	expect(row(1).hasAttribute('data-menu')).toBe(true);
	expect(isSelected(1)).toBe(false);
	expect(isSelected(0)).toBe(true);
	expect(getComputedStyle(cell(1, 'name')).backgroundColor)
		.not.toBe(getComputedStyle(cell(2, 'name')).backgroundColor);
	expect(onChange).not.toHaveBeenCalled();
	await expect.element(rowChecks().nth(0)).toBeChecked();
	await expect.element(rowChecks().nth(1)).not.toBeChecked();

	await userEvent.keyboard('{Escape}');
	await expect.poll(() => page.getByRole('menu').query()).toBeNull();
	expect(row(1).hasAttribute('data-menu')).toBe(false);
	expect(getComputedStyle(cell(1, 'name')).backgroundColor).toBe(getComputedStyle(cell(2, 'name')).backgroundColor);
	expect(isSelected(0)).toBe(true);
	expect(onChange).not.toHaveBeenCalled();
});

test('GS-10: без multiple правая кнопка ещё и выбирает строку', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(example({ rowMenu: true, onSelectedKeysChange: onChange }));
	await userEvent.click(cell(1, 'name'), { button: 'right' });
	await expect.element(menuItem('Открыть Строка 2')).toBeVisible();
	expect(onChange).toHaveBeenLastCalledWith([2]);
	expect(isSelected(1)).toBe(true);
	expect(row(1).getAttribute('aria-current')).toBe('true');
	expect(row(1).hasAttribute('data-menu')).toBe(true);
});

test('GS-10: без пунктов событие не отменено и меню не открывается', async () => {
	await render(example({ rowMenu: true, rowItems: () => null }));

	let prevented: boolean | undefined;
	const listener = (event: Event) => {
		prevented = event.defaultPrevented;
	};
	const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });

	document.addEventListener('contextmenu', listener);
	try {
		cell(0, 'name').dispatchEvent(event);
	}
	finally {
		document.removeEventListener('contextmenu', listener);
	}

	expect(event.defaultPrevented).toBe(false);
	expect(prevented).toBe(false);
	expect(page.getByRole('menu').query()).toBeNull();
});

test('GS-10: правая кнопка на заголовке группы меню не открывает', async () => {
	await render(example({ rowMenu: true, groups: [byCity] }));
	const header = page.getByRole('button', { name: 'Свернуть группу' }).first().element().closest('tr') as HTMLTableRowElement;

	const event = rightClickAt(header, 100, 50);

	await frames();
	expect(event.defaultPrevented).toBe(false);
	expect(page.getByRole('menu').query()).toBeNull();
});

test('GS-10: правая кнопка по ссылке в строке открывает меню строки', async () => {
	await render(example({ rowMenu: true }));

	await userEvent.click(page.getByRole('link', { name: 'Открыть' }).first(), { button: 'right' });

	await expect.element(menuItem('Открыть Строка 1')).toBeVisible();
	expect(row(0).hasAttribute('data-menu')).toBe(true);
});

test('GS-10: после обновления строк пункт меню получает свежую строку', async () => {
	const { rerender } = await render(example({ rowMenu: true, given: rows }));

	rightClickAt(cell(0, 'name'), 100, 60);
	await expect.element(menuItem('Открыть Строка 1')).toBeVisible();

	await rerender(example({
		rowMenu: true,
		given: rows.map((item) => item.id === 1 ? { ...item, name: 'Строка 1 новая' } : item)
	}));

	await expect.element(menuItem('Открыть Строка 1 новая')).toBeVisible();
	expect(menuItem('Открыть Строка 1').query()).toBeNull();
});

test('GS-10: меню с клавиатуры ставит фокус на первый пункт', async () => {
	await render(example({ rowMenu: true }));
	const event = new PointerEvent('contextmenu', { bubbles: true, cancelable: true, pointerType: '' });

	cell(0, 'name').dispatchEvent(event);
	await expect.element(menuItem('Открыть Строка 1')).toHaveFocus();
	expect(event.defaultPrevented).toBe(true);
});

test('GS-10: прокрутка грида закрывает меню строки', async () => {
	const many: Row[] = Array.from({ length: 30 }, (_, index) => ({
		id: index + 1,
		name: `Строка ${String(index + 1)}`,
		city: 'Минск',
		note: ''
	}));

	await render(example({ rowMenu: true, given: many }));
	rightClickAt(cell(0, 'name'), 100, 60);
	await expect.element(menuItem('Открыть Строка 1')).toBeVisible();

	const scroller = table().parentElement as HTMLElement;

	scroller.scrollTo(0, 80);
	await expect.poll(() => page.getByRole('menu').query()).toBeNull();
});

test('GS-11: строку перетаскивают вниз и вверх, onReorder приходит один раз', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample onReorder={onReorder}/></StrictMode>);
	await dragTo(cell(0, 'name'), pointOnRow(2, 'bottom'));
	expect(dragGhost()).not.toBeNull();
	await dropDrag(cell(0, 'name'));
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.lastCall?.[0].map(({ id }) => id)).toEqual([2, 3, 1, 4, 5]);
	expect(onReorder.mock.lastCall?.[1].id).toBe(1);
	expect(dragGhost()).toBeNull();

	await frames();
	onReorder.mockClear();
	await dragTo(cell(4, 'name'), pointOnRow(1, 'top'));
	await dropDrag(cell(4, 'name'));
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.lastCall?.[0].map(({ id }) => id)).toEqual([2, 5, 3, 1, 4]);
});

test('GS-11: отпустили на том же месте, порядок не меняется', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample onReorder={onReorder}/></StrictMode>);
	const source = cell(0, 'name');
	const start = centerOf(source);

	await dragTo(source, { clientX: start.clientX + 8, clientY: start.clientY + 2 });
	expect(dragGhost()).not.toBeNull();
	await dropDrag(source);
	expect(onReorder).not.toHaveBeenCalled();
	expect(dragGhost()).toBeNull();
});

test('GS-12: Esc отменяет перетаскивание и не отмечает строку', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample multiple onReorder={onReorder}/></StrictMode>);
	await dragTo(cell(0, 'name'), pointOnRow(2, 'bottom'));
	expect(dragGhost()).not.toBeNull();
	expect(isSelected(0)).toBe(false);
	await userEvent.keyboard('{Escape}');
	await frames();
	expect(dragGhost()).toBeNull();
	pointerAt(window, 'pointerup', { buttons: 0 });
	cell(0, 'name').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();
	expect(onReorder).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);
});

test('GS-11: отпустили сбоку от таблицы, строка не отмечается', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample multiple onReorder={onReorder}/></StrictMode>);
	const { right } = rectOf(table());
	const { clientY } = centerOf(cell(2, 'name'));

	await dragTo(cell(0, 'name'), { clientX: right + 40, clientY });
	expect(dragGhost()).not.toBeNull();
	await dropDrag(cell(0, 'name'));
	expect(onReorder).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);
	expect(dragGhost()).toBeNull();
});

test('GS-11: под курсором видна копия строки шириной с таблицу, после отпускания она пропадает', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample onReorder={onReorder}/></StrictMode>);
	const source = cell(0, 'name');

	await dragTo(source, pointOnRow(2, 'bottom'));
	const ghost = dragGhost();
	const ghostTable = ghost?.querySelector('table') as HTMLTableElement | null;

	expect(ghost).not.toBeNull();
	expect(ghost?.textContent).toContain('Строка 1');
	expect(ghostTable).not.toBeNull();
	expect(rectOf(ghostTable as Element).width).toBeCloseTo(rectOf(table()).width, 0);
	const before = rectOf(ghostTable as Element).left;
	const target = pointOnRow(2, 'bottom');

	pointerAt(window, 'pointermove', { clientX: target.clientX + 20, clientY: target.clientY });
	await frames(1);
	expect(rectOf(ghostTable as Element).left).toBeCloseTo(before + 20, 0);
	await dropDrag(source);
	expect(dragGhost()).toBeNull();
});

test('GS-12: у нижнего края строки прокручиваются сами', async () => {
	const many = Array.from({ length: 200 }, (_, index): Row => ({
		id: index + 1,
		name: `Строка ${String(index + 1)}`,
		city: 'Минск',
		note: ''
	}));

	await render(<StrictMode><DragExample initial={many}/></StrictMode>);
	const scroller = table().parentElement as HTMLElement;
	const before = lines().map((line) => Number(line.dataset.index));
	const source = cell(0, 'name');
	const start = centerOf(source);
	const { bottom } = rectOf(scroller);

	pointerAt(source, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', { clientX: start.clientX, clientY: bottom - 5 });
	await frames();
	for (let index = 0; index < 120 && scroller.scrollTop < 240; index++) {
		await frames(1);
	}
	expect(scroller.scrollTop).toBeGreaterThan(0);
	const after = lines().map((line) => Number(line.dataset.index));

	expect(Math.max(...after)).toBeGreaterThan(Math.max(...before));
	await userEvent.keyboard('{Escape}');
	await frames();
});

test('GS-11: кнопка и ссылка в строке не перетаскивают её', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample onReorder={onReorder}/></StrictMode>);
	const targets = [
		page.getByRole('link', { name: 'Открыть' }).first().element(),
		page.getByRole('button', { name: 'Нажать' }).first().element()
	];

	for (const target of targets) {
		const start = centerOf(target);

		pointerAt(target, 'pointerdown', start);
		pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
		pointerAt(window, 'pointermove', pointOnRow(2, 'bottom'));
		await frames();
		expect(dragGhost()).toBeNull();
		pointerAt(window, 'pointerup');
		await frames();
	}

	expect(onReorder).not.toHaveBeenCalled();
});

test('GS-13: при группировке строки мышью не перетаскиваются', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample groups={[byCity]} onReorder={onReorder}/></StrictMode>);
	const dataRow = lines().find((line) => line.textContent.includes('Строка 1')) as HTMLTableRowElement;
	const target = [...dataRow.querySelectorAll('td')].find((td) => td.textContent === 'Строка 1') as Element;
	const start = centerOf(target);

	pointerAt(target, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', pointOnRow(2, 'bottom'));
	await frames();
	expect(dragGhost()).toBeNull();
	pointerAt(window, 'pointerup');
	await frames();
	expect(onReorder).not.toHaveBeenCalled();
});

test('GS-14: в fieldset disabled строки не перетаскиваются', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(
		<StrictMode>
			<fieldset disabled>
				<DragExample onReorder={onReorder}/>
			</fieldset>
		</StrictMode>
	);
	const source = cell(0, 'name');

	await dragTo(source, pointOnRow(2, 'bottom'));
	expect(dragGhost()).toBeNull();
	await dropDrag(source);
	expect(onReorder).not.toHaveBeenCalled();
});

test('GS-11: обновление строк посреди перетаскивания сохраняет новый порядок', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();
	const { rerender } = await render(<DragExample given={rows} onReorder={onReorder}/>);
	const source = cell(0, 'name');

	await dragTo(source, pointOnRow(2, 'bottom'));
	const updated = rows.map((item) => item.id === 1 ? { ...item, name: 'Строка 1 новая' } : item);

	await rerender(<DragExample given={updated} onReorder={onReorder}/>);
	await frames();
	await dropDrag(cell(0, 'name'));
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.lastCall?.[0].map(({ id }) => id)).toEqual([2, 3, 1, 4, 5]);
	expect(onReorder.mock.lastCall?.[1].name).toBe('Строка 1 новая');
});

test('GS-11: во время перетаскивания перерисовываются только задетые строки', async () => {
	await render(<DragExample columns={countColumns}/>);
	await frames();
	drawn.mockClear();
	const source = cell(0, 'name');
	const start = centerOf(source);

	pointerAt(source, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', pointOnRow(2, 'bottom'));
	await frames();
	expect(drawn.mock.calls.flat().sort()).toEqual([1, 3]);
	drawn.mockClear();
	const same = pointOnRow(2, 'bottom');

	pointerAt(window, 'pointermove', { clientX: same.clientX, clientY: same.clientY - 1 });
	await frames();
	expect(drawn).not.toHaveBeenCalled();
	drawn.mockClear();
	pointerAt(window, 'pointermove', pointOnRow(3, 'bottom'));
	await frames();
	expect(drawn.mock.calls.flat().sort()).toEqual([3, 4]);
	await userEvent.keyboard('{Escape}');
	await frames();
});

test('GS-6: флажок шапки с keep отмечает страницу, не теряя чужие ключи', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();
	const { rerender } = await render(example({
		multiple: true,
		keep: true,
		given: rows.slice(0, 2),
		onSelectedKeysChange: onChange
	}));

	await userEvent.click(cell(0, 'name'));
	expect(onChange).toHaveBeenLastCalledWith([1]);

	await rerender(example({
		multiple: true,
		keep: true,
		given: rows.slice(2, 4),
		onSelectedKeysChange: onChange
	}));
	await selectAll().click();
	expect(onChange).toHaveBeenLastCalledWith([1, 3, 4]);
	expect(selectionBar().element().textContent).toContain('Выбрано: 3');
	await expect.element(selectAll()).toBeChecked();

	onChange.mockClear();
	await selectAll().click();
	expect(onChange).toHaveBeenLastCalledWith([1]);
	expect(selectionBar().element().textContent).toContain('Выбрано: 1');
	await expect.element(selectAll()).not.toBeChecked();
});

test('GS-6: keep без multiple не рисует полосу выбора', async () => {
	await render(example({ keep: true }));

	expect(selectionBar().query()).toBeNull();
});

test('GS-3: без строк флажок шапки не отмечен и недоступен', async () => {
	await render(example({ multiple: true, given: [] }));

	await expect.element(selectAll()).toBeDisabled();
	await expect.element(selectAll()).not.toBeChecked();
});

test('GS-11: строка после своей верхней соседки остаётся на месте', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><DragExample onReorder={onReorder}/></StrictMode>);
	await dragTo(cell(2, 'name'), pointOnRow(1, 'bottom'));
	expect(dragGhost()).not.toBeNull();
	await dropDrag(cell(2, 'name'));
	expect(onReorder).not.toHaveBeenCalled();
});

test('GS-12: при прокрутке у края место вставки следует за строками', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();
	const many: Row[] = Array.from({ length: 40 }, (_, index) => ({
		id: index + 1,
		name: `Строка ${String(index + 1)}`,
		city: 'Минск',
		note: ''
	}));

	await render(<StrictMode><DragExample initial={many} onReorder={onReorder}/></StrictMode>);
	const scroller = table().parentElement as HTMLElement;
	const scrollerRect = rectOf(scroller);
	const bodyBottom = scrollerRect.top + scroller.clientHeight;
	const pointerY = bodyBottom - 5;
	const source = cell(0, 'name');
	const start = centerOf(source);

	pointerAt(source, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', { clientX: start.clientX, clientY: pointerY });
	await frames();
	for (let index = 0; index < 240 && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1; index++) {
		await frames(1);
	}
	expect(scroller.scrollTop + scroller.clientHeight).toBeGreaterThanOrEqual(scroller.scrollHeight - 1);
	await frames();

	const bodyTop = rectOf(table().tHead as HTMLTableSectionElement).bottom;
	const visible = lines().filter((line) => {
		const box = rectOf(line);

		return box.bottom > bodyTop && box.top < bodyBottom;
	});
	const target = visible.find((line) => rectOf(line).bottom > pointerY) ?? visible[visible.length - 1];

	if (!target) {
		throw new Error('Нет строки под указателем');
	}

	const targetRect = rectOf(target);
	const targetId = Number(target.dataset.index) + 1;
	const side = pointerY < targetRect.top + targetRect.height / 2 ? 'before' : 'after';
	const restIds = many.map(({ id }) => id).filter((id) => id !== 1);
	const targetPosition = restIds.indexOf(targetId);

	restIds.splice(side === 'after' ? targetPosition + 1 : targetPosition, 0, 1);
	expect(getComputedStyle(target.cells[0] as HTMLElement).boxShadow).not.toBe('none');

	pointerAt(window, 'pointerup', { buttons: 0 });
	await frames();
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.lastCall?.[0].map(({ id }) => id)).toEqual(restIds);
});

test('GS-11: картинка в ячейке не начинает перетаскивание во время нажатия', async () => {
	const imageColumns: Array<GridColumn<Row>> = [
		{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
		{
			id: 'name',
			title: 'Имя',
			width: 140,
			cell: ({ name }) => (
				<>
					<img
						alt='Картинка'
						src='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
						style={{ inlineSize: 24, blockSize: 24 }}
					/>
					{name}
				</>
			)
		}
	];

	await render(<StrictMode><DragExample columns={imageColumns}/></StrictMode>);
	const image = page.getByRole('img', { name: 'Картинка' }).first().element();
	const start = centerOf(image);

	pointerAt(image, 'pointerdown', start);
	const during = new DragEvent('dragstart', { bubbles: true, cancelable: true });

	image.dispatchEvent(during);
	expect(during.defaultPrevented).toBe(true);

	pointerAt(window, 'pointerup', { buttons: 0 });
	const after = new DragEvent('dragstart', { bubbles: true, cancelable: true });

	image.dispatchEvent(after);
	expect(after.defaultPrevented).toBe(false);
});

test('GS-13: свёрнутая группа не даёт перетаскивать совпавшие по номеру строки', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();
	const groupedRows: Row[] = [
		{ id: 1, name: 'A1', city: 'A', note: '' },
		{ id: 2, name: 'A2', city: 'A', note: '' },
		{ id: 3, name: 'B3', city: 'B', note: '' },
		{ id: 4, name: 'B4', city: 'B', note: '' }
	];
	const byLetter: GridSort = { columnId: 'city', direction: SortDirection.Asc };

	await render(<StrictMode><DragExample initial={groupedRows} groups={[byLetter]} onReorder={onReorder}/></StrictMode>);
	await page.getByRole('button', { name: 'Свернуть группу' }).first().click();
	await frames();

	const b3 = lines().find((line) => line.textContent.includes('B3')) as HTMLTableRowElement;
	const target = [...b3.querySelectorAll('td')].find((td) => td.textContent === 'B3') as HTMLElement;
	const start = centerOf(target);

	expect(b3.dataset.index).toBe('2');
	pointerAt(target, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', pointOnRow(3, 'bottom'));
	await frames();
	expect(dragGhost()).toBeNull();
	pointerAt(window, 'pointerup');
	await frames();
	expect(onReorder).not.toHaveBeenCalled();
});

test('GS-13: новая несохранённая строка сверху не даёт перетаскивать строки', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();

	await render(<StrictMode><EditingDragExample onReorder={onReorder}/></StrictMode>);
	await page.getByRole('button', { name: 'Добавить', exact: true }).click();
	await expect.poll(() => row(0).textContent).toContain('Новая строка');

	const source = cell(0, 'name');
	const start = centerOf(source);

	pointerAt(source, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', pointOnRow(2, 'bottom'));
	await frames();
	expect(dragGhost()).toBeNull();
	pointerAt(window, 'pointerup');
	await frames();
	expect(onReorder).not.toHaveBeenCalled();
});

test('GS-10: пропавшая строка закрывает меню и не открывает его снова', async () => {
	const { rerender } = await render(example({ rowMenu: true, given: rows }));

	rightClickAt(cell(0, 'name'), 100, 60);
	await expect.element(menuItem('Открыть Строка 1')).toBeVisible();
	expect(row(0).hasAttribute('data-menu')).toBe(true);

	await rerender(example({ rowMenu: true, given: rows.slice(1) }));
	await expect.poll(() => page.getByRole('menu').query()).toBeNull();
	expect(lines()[0]?.textContent).toContain('Строка 2');

	await rerender(example({ rowMenu: true, given: rows }));
	await frames();
	expect(page.getByRole('menu').query()).toBeNull();
	expect(lines()[0]?.hasAttribute('data-menu')).toBe(false);
});

test('GS-10: пустой массив пунктов не отменяет событие и не открывает меню', async () => {
	const { rerender } = await render(example({ rowMenu: true, rowItems: () => [] }));
	const empty = rightClickAt(cell(0, 'name'), 100, 60);

	await frames();
	expect(empty.defaultPrevented).toBe(false);
	expect(page.getByRole('menu').query()).toBeNull();

	await rerender(example({
		rowMenu: true,
		rowItems: () => rows.filter(({ id }) => id > rows.length).map((item) => (
			<Menu.Item key={item.id}>Открыть {item.name}</Menu.Item>
		))
	}));
	const mapped = rightClickAt(cell(0, 'name'), 100, 60);

	await frames();
	expect(mapped.defaultPrevented).toBe(false);
	expect(page.getByRole('menu').query()).toBeNull();
});

test('GS-11: грид в ячейке последней строки не мешает встать строке последней', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();
	const lastId = rows[rows.length - 1]?.id;
	const nestedLastColumns: Array<GridColumn<Row>> = columns.map((column) => column.id === 'name'
		? {
			...column,
			cell: (item) => item.id === lastId
				? (
					<Grid
						aria-label='Внутренний'
						columns={innerColumns}
						rows={[item]}
						getRowKey={getRowKey}
						height='content'
					/>
				)
				: item.name
		}
		: column);

	await render(<StrictMode><DragExample columns={nestedLastColumns} onReorder={onReorder}/></StrictMode>);
	const outer = [...table().tBodies[0]?.rows ?? []].filter((line) => line.dataset.index !== undefined);
	const source = outer[0]?.cells[columnIndex('name')] as HTMLElement;
	const lastCell = outer[outer.length - 1]?.cells[columnIndex('name')] as HTMLElement;
	const lastRect = rectOf(lastCell);
	const start = centerOf(source);

	pointerAt(source, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	pointerAt(window, 'pointermove', { clientX: lastRect.left + lastRect.width / 2, clientY: lastRect.bottom + 4 });
	await frames();
	expect(dragGhost()).not.toBeNull();
	pointerAt(window, 'pointerup');
	await frames();
	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.lastCall?.[0].map(({ id }) => id)).toEqual([2, 3, 4, 5, 1]);
});

test('GS-11: справа за рамкой узкого грида, но поверх широкой таблицы, строка не встаёт', async () => {
	const onReorder = vi.fn<(next: readonly Row[], moved: Row) => void>();
	const wideColumns: Array<GridColumn<Row>> = columns.map((column) => ({ ...column, width: 240 }));

	await render(<StrictMode><DragExample columns={wideColumns} width={600} onReorder={onReorder}/></StrictMode>);
	const scroller = table().parentElement as HTMLElement;
	const scrollerRect = rectOf(scroller);
	const dropX = scrollerRect.right + 40;
	const { clientY } = pointOnRow(2, 'bottom');

	expect(rectOf(table()).width).toBeCloseTo(1200, 0);
	expect(rectOf(table()).right).toBeGreaterThan(dropX);
	await dragTo(cell(0, 'name'), { clientX: dropX, clientY });
	expect(dragGhost()).not.toBeNull();
	await dropDrag(cell(0, 'name'));
	expect(onReorder).not.toHaveBeenCalled();
	expect(dragGhost()).toBeNull();
});

test('GE-12: новую строку нельзя отметить и открыть на ней меню, после сохранения всё работает', async () => {
	const onChange = vi.fn<(keys: readonly RowKey[]) => void>();
	const view = (multiple: boolean) => (
		<StrictMode>
			<EditingRowsExample multiple={multiple} rowMenu onSelectedKeysChange={onChange}/>
		</StrictMode>
	);
	const { rerender } = await render(view(true));
	const add = page.getByRole('button', { name: 'Добавить', exact: true });

	await add.click();
	await expect.poll(() => row(0).hasAttribute('data-new')).toBe(true);

	const rowCheck = page.getByRole('checkbox', { name: 'Выбрать строку' }).first();

	await expect.element(rowCheck).toBeDisabled();
	await userEvent.click(cell(0, 'id'));
	await frames();
	expect(onChange).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);

	await rerender(view(false));
	await frames();
	expect(row(0).hasAttribute('data-new')).toBe(true);
	await userEvent.click(cell(0, 'id'));
	await frames();
	expect(onChange).not.toHaveBeenCalled();
	expect(isSelected(0)).toBe(false);

	const event = rightClickAt(cell(0, 'id'), 100, 60);

	await frames();
	expect(event.defaultPrevented).toBe(false);
	expect(page.getByRole('menu').query()).toBeNull();
	expect(isSelected(0)).toBe(false);
	expect(onChange).not.toHaveBeenCalled();

	await userEvent.click(page.getByRole('button', { name: 'Снаружи', exact: true }));
	await expect.poll(() => lines().find((line) => line.textContent.includes('Новая строка'))?.hasAttribute('data-new') ?? true)
		.toBe(false);

	await rerender(view(true));
	await frames();
	const savedIndex = lines().findIndex((line) => line.textContent.includes('Новая строка'));

	expect(savedIndex).toBeGreaterThanOrEqual(0);
	await expect.element(page.getByRole('checkbox', { name: 'Выбрать строку' }).nth(savedIndex)).not.toBeDisabled();
	await userEvent.click(cell(savedIndex, 'id'));
	await frames();
	expect(isSelected(savedIndex)).toBe(true);
	expect(onChange).toHaveBeenLastCalledWith([6]);

	const savedEvent = rightClickAt(cell(savedIndex, 'id'), 100, 60);

	expect(savedEvent.defaultPrevented).toBe(true);
	await expect.element(menuItem('Открыть Новая строка')).toBeVisible();
});

test('GS-10: пустые фрагменты в пунктах меню не открывают меню, пункты внутри фрагмента открывают', async () => {
	const { rerender } = await render(example({ rowMenu: true, rowItems: () => <>{false}</> }));
	const empty = rightClickAt(cell(0, 'name'), 100, 60);

	await frames();
	expect(empty.defaultPrevented).toBe(false);
	expect(page.getByRole('menu').query()).toBeNull();

	await rerender(example({
		rowMenu: true,
		rowItems: () => <><>{false}</><>{null}</></>
	}));
	const nested = rightClickAt(cell(0, 'name'), 100, 60);

	await frames();
	expect(nested.defaultPrevented).toBe(false);
	expect(page.getByRole('menu').query()).toBeNull();

	await rerender(example({
		rowMenu: true,
		rowItems: () => <><><Menu.Item>Открыть {rows[0]?.name}</Menu.Item></></>
	}));
	const withItems = rightClickAt(cell(0, 'name'), 100, 60);

	expect(withItems.defaultPrevented).toBe(true);
	await expect.element(menuItem('Открыть Строка 1')).toBeVisible();
});
