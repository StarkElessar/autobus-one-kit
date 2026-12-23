import '#styles/tokens.css';

import { type CSSProperties, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Input } from '#components/input';
import { Menu } from '#components/menu';
import { applyTheme } from '#storybook/themes';

import { type DataColumn, DataGrid, type GridFeature, type GridSort, type RowKey, SortDirection, useGridCellEditing } from '../grid';
import type { TreeKey } from '../tree-view';

import { TreeList, type TreeListDropEvent, type TreeListProps } from '.';

interface Row {
	id: number;
	parentId: number | null;
	name: string;
	amount: number;
	day: string | null;
}

const smallRows: Row[] = [
	{ id: 1, parentId: null, name: 'Отдел Б', amount: 30, day: '2026-03-10' },
	{ id: 2, parentId: null, name: 'Отдел А', amount: 10, day: '2026-01-05' },
	{ id: 11, parentId: 1, name: 'Группа 10', amount: 5, day: '2026-02-01' },
	{ id: 3, parentId: null, name: 'Отдел В', amount: 20, day: '2026-01-20' },
	{ id: 12, parentId: 1, name: 'Группа 2', amount: 7, day: null },
	{ id: 111, parentId: 11, name: 'Иван', amount: 1, day: '2026-01-15' },
	{ id: 112, parentId: 11, name: 'анна', amount: 2, day: '2026-01-10' },
	{ id: 31, parentId: 3, name: 'Склад', amount: 4, day: '2026-01-01' },
	{ id: 99, parentId: 777, name: 'Сирота', amount: 0, day: null }
];

const getRowKey = (row: Row) => row.id;
const getParentKey = (row: Row) => row.parentId;

const columns: Array<DataColumn<Row>> = [
	{ type: 'text', field: 'name', title: 'Название' },
	{ type: 'number', field: 'amount', title: 'Сумма' },
	{ type: 'date', field: 'day', title: 'День' },
	{ id: 'note', title: 'Заметка', cell: () => '—' }
];

const editableColumns: Array<DataColumn<Row>> = [
	{
		type: 'text',
		field: 'name',
		title: 'Название',
		edit: ({ row, change }) => (
			<Input
				aria-label='Название'
				value={row.name}
				onValueChange={(name) => {
					change({ name });
				}}
			/>
		)
	},
	{ type: 'number', field: 'amount', title: 'Сумма' },
	{ type: 'date', field: 'day', title: 'День' },
	{ id: 'note', title: 'Заметка', cell: () => '—' }
];

const longColumns: Array<DataColumn<Row>> = [
	{ type: 'text', field: 'name', title: 'Название', width: 120, stretch: false },
	{ type: 'number', field: 'amount', title: 'Сумма', width: 120, stretch: false }
];

const makeBigRows = (): Row[] => {
	const rows: Row[] = [];

	for (let root = 1; root <= 100; root++) {
		rows.push({ id: root, parentId: null, name: `Раздел ${String(root)}`, amount: root, day: null });

		for (let child = 1; child <= 99; child++) {
			rows.push({
				id: root * 1000 + child,
				parentId: root,
				name: `Лист ${String(root)}.${String(child)}`,
				amount: child,
				day: null
			});
		}
	}

	return rows;
};

const bigRows = makeBigRows();
const bigRootKeys = Array.from({ length: 100 }, (_, index) => index + 1);
const lastLeafKey = 100 * 1000 + 99;

const table = () => page.getByRole('table', { name: 'Структура' }).element() as HTMLTableElement;
const scroller = () => table().parentElement as HTMLElement;
const gridRoot = () => {
	const root = table().closest<HTMLElement>('[data-grid]');

	if (!root) {
		throw new Error('Корень грида не найден');
	}

	return root;
};
const lines = () => [...table().querySelectorAll<HTMLTableRowElement>('tbody tr[data-index]')];
const keys = () => lines().map((line) => line.getAttribute('data-tree-key') ?? '');
const maybeRow = (key: number) =>
	table().querySelector<HTMLTableRowElement>(`tbody tr[data-tree-key="${String(key)}"]`);
const rowOf = (key: number) => {
	const row = maybeRow(key);

	if (!row) {
		throw new Error(`Строка ${String(key)} не найдена`);
	}

	return row;
};
const toggleOf = (key: number) => {
	const toggle = rowOf(key).querySelector<HTMLElement>('[data-tree-toggle]');

	if (!toggle) {
		throw new Error(`Стрелка строки ${String(key)} не найдена`);
	}

	return toggle;
};
const valueOf = (key: number) => {
	const value = rowOf(key).querySelector<HTMLElement>('[data-tree-value]');

	if (!value) {
		throw new Error(`Значение строки ${String(key)} не найдено`);
	}

	return value;
};
const columnIndex = (columnId: string) => [...(table().tHead?.rows[0]?.cells ?? [])]
	.findIndex((head) => head.dataset.column === columnId);
const cellOf = (key: number, columnId: string) => rowOf(key).cells[columnIndex(columnId)] as HTMLElement;
const headOf = (columnId: string) => {
	const head = table().tHead?.querySelector<HTMLTableCellElement>(`th[data-column="${columnId}"]`);

	if (!head) {
		throw new Error(`Шапка ${columnId} не найдена`);
	}

	return head;
};
const rowCheckbox = (key: number) => {
	const input = rowOf(key).querySelector<HTMLInputElement>('input[type="checkbox"]');

	if (!input) {
		throw new Error(`Флажок строки ${String(key)} не найден`);
	}

	return input;
};
const selectAll = () => page.getByRole('checkbox', { name: 'Выбрать все строки' });
const expandButton = (action: string) => {
	const button = document.querySelector<HTMLButtonElement>(`[data-level-action="${action}"]`);

	if (!button) {
		throw new Error(`Кнопка ${action} не найдена`);
	}

	return button;
};
const isExpandDisabled = (action: string) => expandButton(action).getAttribute('aria-disabled') === 'true';
const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};
const wait = (ms: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, ms);
});
const rectOf = (element: Element) => element.getBoundingClientRect();
const centerOf = (element: Element) => {
	const rect = rectOf(element);

	return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
};
const pointOnRow = (key: number, place: 'top' | 'middle' | 'bottom') => {
	const rect = rectOf(rowOf(key));
	const ratio = place === 'top' ? 0.2 : place === 'bottom' ? 0.8 : 0.5;

	return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height * ratio };
};
const pointerAt = (target: EventTarget, type: string, init: PointerEventInit = {}) =>
	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		button: 0,
		buttons: type === 'pointerup' ? 0 : 1,
		pointerType: 'mouse',
		...init
	}));
const startDrag = (from: Element) => {
	const start = centerOf(from);

	pointerAt(from, 'pointerdown', start);
	pointerAt(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
};
const moveTo = async (point: { clientX: number; clientY: number }) => {
	pointerAt(window, 'pointermove', point);
	await frames();
};
const dropDrag = async (from: Element) => {
	pointerAt(window, 'pointerup');
	from.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();
};
const cancelDrag = async () => {
	await userEvent.keyboard('{Escape}');
	await frames();
	pointerAt(window, 'pointerup');
	await frames();
};
const visibleRows = () => {
	const bodyTop = rectOf(table().tHead as HTMLTableSectionElement).bottom;
	const bodyBottom = rectOf(scroller()).bottom;

	return lines().filter((line) => {
		const box = rectOf(line);

		return box.top >= bodyTop - 2 && box.bottom <= bodyBottom + 2;
	});
};

function EditableTreeList() {
	const editing = useGridCellEditing<Row>({
		rows: smallRows,
		getRowKey,
		onSave: () => Promise.resolve()
	});

	return (
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={editableColumns}
				rows={smallRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={400}
				defaultExpandedKeys={[1]}
				features={[editing.feature]}
			/>
		</div>
	);
}

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('TL-1: без раскрытия видны только корни в порядке rows', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
		/>
	);

	expect(keys()).toEqual(['1', '2', '3', '99']);
});

test('TL-1: раскрытый родитель ставит детей сразу под собой в порядке rows', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			defaultExpandedKeys={[1]}
		/>
	);

	expect(keys()).toEqual(['1', '11', '12', '2', '3', '99']);
});

test('TL-1: раскрытые 1 и 11 показывают своих детей до следующего соседа', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			defaultExpandedKeys={[1, 11]}
		/>
	);

	expect(keys()).toEqual(['1', '11', '111', '112', '12', '2', '3', '99']);
});

test('TL-1: строки с родителями в петле видны как корни и не зацикливают грид', async () => {
	const cycleRows: Row[] = [
		{ id: 5, parentId: 6, name: 'Пятый', amount: 5, day: null },
		{ id: 6, parentId: 5, name: 'Шестой', amount: 6, day: null }
	];

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={cycleRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
		/>
	);

	expect(keys()).toEqual(['5', '6']);
});

test('TL-2: стрелка есть у строк с детьми, у листа на её месте пустое место', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
		/>
	);

	expect(rowOf(1).querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(rowOf(3).querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(rowOf(2).querySelector('[data-tree-toggle]')).toBeNull();
	expect(rowOf(2).querySelector('[data-tree-toggle-space]')).not.toBeNull();
});

test('TL-2: уровень растёт с вложенностью, отступ сдвигает значение, лист на отступе корня', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			defaultExpandedKeys={[1, 11]}
		/>
	);

	expect(rowOf(1).getAttribute('data-tree-level')).toBe('0');
	expect(rowOf(11).getAttribute('data-tree-level')).toBe('1');
	expect(rowOf(111).getAttribute('data-tree-level')).toBe('2');
	expect(rectOf(valueOf(11)).left).toBeGreaterThan(rectOf(valueOf(1)).left);
	expect(Math.abs(rectOf(valueOf(2)).left - rectOf(valueOf(1)).left)).toBeLessThanOrEqual(1);
});

test('TL-2: по умолчанию дерево рисуется в первой видимой колонке', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
		/>
	);

	expect(cellOf(1, 'name').querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(cellOf(1, 'amount').querySelector('[data-tree-toggle]')).toBeNull();
});

test('TL-2: treeColumn переносит стрелку в выбранную колонку', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			treeColumn='amount'
			height={300}
		/>
	);

	expect(cellOf(1, 'amount').querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(cellOf(1, 'name').querySelector('[data-tree-toggle]')).toBeNull();
});

test('TL-2: скрытая колонка treeColumn возвращает дерево в первую видимую', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			treeColumn='amount'
			columnsState={{ visible: { amount: false } }}
			height={300}
		/>
	);

	expect(cellOf(1, 'name').querySelector('[data-tree-toggle]')).not.toBeNull();
});

test('TL-2: massSelection не делает колонку флажков колонкой дерева', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			massSelection
		/>
	);

	expect(cellOf(1, 'name').querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(cellOf(1, '$select').querySelector('[data-tree-toggle]')).toBeNull();
});

test('TL-2: длинное значение в узкой колонке переносится и делает строку выше соседней', async () => {
	const longName = 'Длинный текст '.repeat(15).slice(0, 200);
	const longRows: Row[] = [
		{ id: 1, parentId: null, name: longName, amount: 1, day: null },
		{ id: 2, parentId: null, name: 'Коротко', amount: 2, day: null }
	];

	await render(
		<div style={{ inlineSize: 240 }}>
			<TreeList
				aria-label='Структура'
				columns={longColumns}
				rows={longRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height='content'
			/>
		</div>
	);

	expect(rectOf(rowOf(1)).height).toBeGreaterThan(rectOf(rowOf(2)).height);
});

test('TL-3: клик по стрелке раскрывает строку, не меняя выбор и не передавая клик строке', async () => {
	const onSelectedKeysChange = vi.fn();
	const onRowClick = vi.fn();
	const rowClickFeature: GridFeature<Row> = { onRowClick };

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			features={[rowClickFeature]}
			onSelectedKeysChange={onSelectedKeysChange}
		/>
	);

	await userEvent.click(toggleOf(1));
	await frames();
	expect(keys()).toEqual(['1', '11', '12', '2', '3', '99']);
	expect(toggleOf(1).getAttribute('aria-expanded')).toBe('true');
	expect(rowOf(1).getAttribute('data-tree-expanded')).toBe('true');
	expect(rowOf(1).hasAttribute('data-selected')).toBe(false);
	expect(onSelectedKeysChange).not.toHaveBeenCalled();
	expect(onRowClick).not.toHaveBeenCalled();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(keys()).toEqual(['1', '2', '3', '99']);
	expect(toggleOf(1).getAttribute('aria-expanded')).toBe('false');
	expect(rowOf(1).getAttribute('data-tree-expanded')).toBe('false');
	expect(onSelectedKeysChange).not.toHaveBeenCalled();
	expect(onRowClick).not.toHaveBeenCalled();
});

test('TL-3: стрелка переключается кликом, Enter и пробелом и держит фокус', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
		/>
	);

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeRow(11)).not.toBeNull();
	expect(document.activeElement).toBe(toggleOf(1));

	await userEvent.keyboard('{Enter}');
	await frames();
	expect(maybeRow(11)).toBeNull();
	expect(document.activeElement).toBe(toggleOf(1));

	await userEvent.keyboard('{Enter}');
	await frames();
	expect(maybeRow(11)).not.toBeNull();
	expect(document.activeElement).toBe(toggleOf(1));

	await userEvent.keyboard(' ');
	await frames();
	expect(maybeRow(11)).toBeNull();
	expect(document.activeElement).toBe(toggleOf(1));
});

test('TL-3: раскрытие потомков запоминается после сворачивания родителя', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
		/>
	);

	await userEvent.click(toggleOf(1));
	await frames();
	await userEvent.click(toggleOf(11));
	await frames();
	expect(maybeRow(111)).not.toBeNull();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeRow(11)).toBeNull();
	expect(maybeRow(111)).toBeNull();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeRow(111)).not.toBeNull();
	expect(toggleOf(11).getAttribute('aria-expanded')).toBe('true');
});

test('TL-3: двойной клик по строке не раскрывает её и доходит до страницы', async () => {
	const onRowDoubleClick = vi.fn();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			features={[{ onRowDoubleClick }]}
		/>
	);

	await userEvent.dblClick(valueOf(3));
	await frames();
	expect(maybeRow(31)).toBeNull();
	expect(toggleOf(3).getAttribute('aria-expanded')).toBe('false');
	expect(onRowDoubleClick).toHaveBeenCalledWith(
		expect.objectContaining({ id: 3 }),
		expect.objectContaining({ id: 'name' }),
		expect.anything(),
		expect.anything()
	);
});

test('TL-4: defaultExpandedKeys раскрывает строки сразу', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			defaultExpandedKeys={[1]}
		/>
	);

	expect(maybeRow(11)).not.toBeNull();
	expect(toggleOf(1).getAttribute('aria-expanded')).toBe('true');
});

test('TL-4: управляемый expandedKeys не меняет вид без нового значения страницы', async () => {
	const onExpandedChange = vi.fn<(keys: readonly TreeKey[]) => void>();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			expandedKeys={[1]}
			onExpandedChange={onExpandedChange}
		/>
	);

	await userEvent.click(toggleOf(1));
	await frames();
	expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith([]);
	expect(maybeRow(11)).not.toBeNull();
	expect(toggleOf(1).getAttribute('aria-expanded')).toBe('true');
});

test('TL-4: новые объекты rows с теми же ключами сохраняют раскрытие', async () => {
	const view = (rows: readonly Row[]) => (
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			defaultExpandedKeys={[1]}
		/>
	);
	const screen = await render(view(smallRows));

	await userEvent.click(toggleOf(11));
	await frames();
	expect(maybeRow(111)).not.toBeNull();

	await screen.rerender(view(smallRows.map((row) => ({ ...row }))));
	await frames();
	expect(maybeRow(111)).not.toBeNull();
	expect(toggleOf(11).getAttribute('aria-expanded')).toBe('true');
});

test('TL-4: строка, пропавшая из rows и вернувшаяся, снова раскрыта', async () => {
	const without3 = smallRows.filter(({ id }) => id !== 3);
	const view = (rows: readonly Row[]) => (
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
		/>
	);
	const screen = await render(view(smallRows));

	await userEvent.click(toggleOf(3));
	await frames();
	expect(maybeRow(31)).not.toBeNull();

	await screen.rerender(view(without3));
	await frames();
	expect(maybeRow(3)).toBeNull();

	await screen.rerender(view(smallRows));
	await frames();
	expect(toggleOf(3).getAttribute('aria-expanded')).toBe('true');
	expect(maybeRow(31)).not.toBeNull();
});

test('TL-5: большое дерево держит меньше 100 строк в разметке и открывается быстро', async () => {
	const startedAt = performance.now();

	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={bigRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={300}
				defaultExpandedKeys={bigRootKeys}
			/>
		</div>
	);
	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	expect(lines().length).toBeLessThan(100);
	expect(performance.now() - startedAt).toBeLessThan(3000);
});

test('TL-5: прокрутка большого дерева доходит до последнего ребёнка последнего корня', async () => {
	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={bigRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={300}
				defaultExpandedKeys={bigRootKeys}
			/>
		</div>
	);
	await expect.poll(() => maybeRow(1) !== null).toBe(true);

	await expect.poll(() => {
		const area = scroller();

		area.scrollTop = area.scrollHeight;
		const row = maybeRow(lastLeafKey);

		if (!row) {
			return false;
		}

		const box = rectOf(row);
		const bodyTop = rectOf(table().tHead as HTMLTableSectionElement).bottom;
		const bodyBottom = rectOf(area).bottom;

		return box.top >= bodyTop - 2 && box.bottom <= bodyBottom + 2;
	}, { timeout: 3000 }).toBe(true);
	expect(lines().length).toBeLessThan(100);
});

test('TL-5: свёртывание первого корня большого дерева убирает детей без задержки', async () => {
	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={bigRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={300}
				defaultExpandedKeys={bigRootKeys}
			/>
		</div>
	);
	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	const startedAt = performance.now();

	await userEvent.click(toggleOf(1));
	await expect.poll(() => maybeRow(1001) === null).toBe(true);
	expect(performance.now() - startedAt).toBeLessThan(1000);
	expect(keys().slice(0, 2)).toEqual(['1', '2']);
});

test('TL-6: новый selectedKeys прокручивает большое дерево к выбранной строке', async () => {
	const view = (selectedKeys?: readonly number[]) => (
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={bigRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={300}
				defaultExpandedKeys={bigRootKeys}
				selectedKeys={selectedKeys}
			/>
		</div>
	);
	const screen = await render(view());

	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	await screen.rerender(view([lastLeafKey]));
	await expect.poll(() => {
		const row = maybeRow(lastLeafKey);

		if (!row) {
			return false;
		}

		const box = rectOf(row);
		const bodyTop = rectOf(table().tHead as HTMLTableSectionElement).bottom;
		const bodyBottom = rectOf(scroller()).bottom;

		return box.top >= bodyTop - 2 && box.bottom <= bodyBottom + 2;
	}, { timeout: 3000 }).toBe(true);
	expect(scroller().scrollTop).toBeGreaterThan(0);
});

test('TL-6: выбор кликом внутри грида не прокручивает тело', async () => {
	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={bigRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={300}
				defaultExpandedKeys={bigRootKeys}
			/>
		</div>
	);
	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	scroller().scrollTop = 2000;
	await frames();
	const before = scroller().scrollTop;
	const visible = visibleRows();
	const target = visible[Math.floor(visible.length / 2)];

	if (!target) {
		throw new Error('Нет видимой строки');
	}

	const value = target.querySelector<HTMLElement>('[data-tree-value]');

	if (!value) {
		throw new Error('Нет значения строки');
	}

	await userEvent.click(value);
	await frames();
	expect(before).toBeGreaterThan(0);
	expect(scroller().scrollTop).toBe(before);
});

test('TL-7: шапка сортирует соседей по тексту, числа внутри текста и без учёта регистра', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height='content'
			defaultExpandedKeys={[1, 11]}
		/>
	);

	await userEvent.click(page.getByRole('button', { name: 'Название', exact: true }));
	await frames();
	expect(keys()).toEqual(['2', '1', '12', '11', '112', '111', '3', '99']);

	await userEvent.click(page.getByRole('button', { name: 'Название', exact: true }));
	await frames();
	expect(keys()).toEqual(['99', '3', '1', '11', '111', '112', '12', '2']);

	await userEvent.click(page.getByRole('button', { name: 'Название', exact: true }));
	await frames();
	expect(keys()).toEqual(['1', '11', '111', '112', '12', '2', '3', '99']);
});

test('TL-7: сортировка по «Сумма» сравнивает числа и сохраняет детей под родителями', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height='content'
			defaultExpandedKeys={[1]}
		/>
	);

	await userEvent.click(page.getByRole('button', { name: 'Сумма', exact: true }));
	await frames();
	expect(keys()).toEqual(['99', '2', '3', '1', '11', '12']);
});

test('TL-7: сортировка по «День» ставит null в конец при возрастании и в начало при убывании', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height='content'
			defaultExpandedKeys={[1, 11]}
		/>
	);

	await userEvent.click(page.getByRole('button', { name: 'День', exact: true }));
	await frames();
	expect(keys()).toEqual(['2', '3', '1', '11', '112', '111', '12', '99']);

	await userEvent.click(page.getByRole('button', { name: 'День', exact: true }));
	await frames();
	expect(keys()).toEqual(['99', '1', '12', '11', '111', '112', '3', '2']);
});

test('TL-7: колонка без field и value не сортируется', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			defaultExpandedKeys={[1]}
		/>
	);
	const before = keys();

	expect(headOf('note').hasAttribute('aria-sort')).toBe(false);
	expect(page.getByRole('button', { name: 'Заметка', exact: true }).query()).toBeNull();
	await userEvent.click(headOf('note'));
	await frames();
	expect(keys()).toEqual(before);
	expect(headOf('note').hasAttribute('aria-sort')).toBe(false);
});

test('TL-7: defaultSort сразу сортирует строки', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height='content'
			defaultExpandedKeys={[1]}
			defaultSort={{ columnId: 'amount', direction: SortDirection.Desc }}
		/>
	);

	expect(keys()).toEqual(['1', '12', '11', '3', '2', '99']);
});

test('TL-7: управляемый sort меняет порядок только после нового значения страницы', async () => {
	const onSortChange = vi.fn();
	const view = (sort: GridSort | null | undefined) => (
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			sort={sort}
			onSortChange={onSortChange}
		/>
	);
	const screen = await render(view(null));

	await userEvent.click(page.getByRole('button', { name: 'Название', exact: true }));
	await frames();
	expect(onSortChange).toHaveBeenCalledExactlyOnceWith({ columnId: 'name', direction: SortDirection.Asc });
	expect(keys()).toEqual(['1', '2', '3', '99']);

	await screen.rerender(view({ columnId: 'name', direction: SortDirection.Asc }));
	await frames();
	expect(keys()).toEqual(['2', '1', '3', '99']);
});

test('TL-7: равные значения сохраняют порядок rows', async () => {
	const equalRows: Row[] = [
		{ id: 7, parentId: null, name: 'Первый', amount: 5, day: null },
		{ id: 4, parentId: null, name: 'Второй', amount: 5, day: null },
		{ id: 9, parentId: null, name: 'Третий', amount: 5, day: null }
	];

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={equalRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
		/>
	);

	await userEvent.click(page.getByRole('button', { name: 'Сумма', exact: true }));
	await frames();
	expect(keys()).toEqual(['7', '4', '9']);

	await userEvent.click(page.getByRole('button', { name: 'Сумма', exact: true }));
	await frames();
	expect(keys()).toEqual(['7', '4', '9']);
});

const manualColumns: Array<DataColumn<Row>> = columns.map((column) => (
	column.id === 'note' ? { id: 'note', title: 'Заметка', cell: () => '—', sortable: true } : column
));

const manualView = (rows: Row[], props: Partial<TreeListProps<Row>> = {}) => (
	<TreeList
		aria-label='Структура'
		columns={manualColumns}
		rows={rows}
		getRowKey={getRowKey}
		getParentKey={getParentKey}
		height='content'
		defaultExpandedKeys={[1]}
		manualSort
		{...props}
	/>
);

test('TL-16: manualSort: клик по шапке зовёт onSortChange и ставит стрелку, порядок строк прежний', async () => {
	const onSortChange = vi.fn();

	await render(manualView(smallRows, { onSortChange }));
	const before = keys();

	await userEvent.click(page.getByRole('button', { name: 'Сумма', exact: true }));
	await frames();
	expect(onSortChange).toHaveBeenCalledExactlyOnceWith({ columnId: 'amount', direction: SortDirection.Asc });
	expect(headOf('amount').getAttribute('aria-sort')).toBe('ascending');
	expect(keys()).toEqual(before);
});

test('TL-16: manualSort: строки стоят в порядке новых rows, дети под родителем, раскрытие на месте', async () => {
	const sort: GridSort = { columnId: 'amount', direction: SortDirection.Asc };
	const screen = await render(manualView(smallRows, { sort }));

	expect(keys()).toEqual(['1', '11', '12', '2', '3', '99']);
	await screen.rerender(manualView([...smallRows].reverse(), { sort }));
	await frames();
	expect(keys()).toEqual(['99', '3', '2', '1', '12', '11']);
});

test('TL-16: manualSort: колонка без field и value сортируется', async () => {
	const onSortChange = vi.fn();

	await render(manualView(smallRows, { onSortChange }));
	await userEvent.click(page.getByRole('button', { name: 'Заметка', exact: true }));
	expect(onSortChange).toHaveBeenCalledExactlyOnceWith({ columnId: 'note', direction: SortDirection.Asc });
});

test('TL-8: подвала страниц нет, видны все корни и раскрытые дети', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height='content'
			defaultExpandedKeys={[1, 11, 3]}
		/>
	);

	expect(page.getByRole('navigation').query()).toBeNull();
	expect(page.getByRole('button', { name: /^Страница \d+$/ }).query()).toBeNull();
	expect(lines()).toHaveLength(9);
	expect(keys().filter((key) => ['1', '2', '3', '99'].includes(key))).toEqual(['1', '2', '3', '99']);
	expect(keys()).toEqual(['1', '11', '111', '112', '12', '2', '3', '31', '99']);
});

test('TL-9: флажок шапки отмечает все строки, включая свёрнутые ветки', async () => {
	const onSelectedKeysChange = vi.fn<(keys: readonly RowKey[]) => void>();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			massSelection
			onSelectedKeysChange={onSelectedKeysChange}
		/>
	);

	await selectAll().click();
	await frames();
	const selected = [...(onSelectedKeysChange.mock.lastCall?.[0] ?? [])]
		.map(Number)
		.sort((left, right) => left - right);

	expect(selected).toEqual([1, 2, 3, 11, 12, 31, 99, 111, 112]);
	await expect.element(selectAll()).toBeChecked();
});

test('TL-9: отметка родителя не отмечает детей', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			massSelection
		/>
	);

	await userEvent.click(rowCheckbox(1));
	await frames();
	expect(rowCheckbox(1).checked).toBe(true);

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeRow(11)).not.toBeNull();
	expect(maybeRow(12)).not.toBeNull();
	expect(rowCheckbox(11).checked).toBe(false);
	expect(rowCheckbox(12).checked).toBe(false);
});

test('TL-9: отметка строки остаётся после сворачивания и раскрытия ветки', async () => {
	const onSelectedKeysChange = vi.fn();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			massSelection
			defaultExpandedKeys={[1, 11]}
			onSelectedKeysChange={onSelectedKeysChange}
		/>
	);

	await userEvent.click(rowCheckbox(111));
	await frames();
	expect(rowCheckbox(111).checked).toBe(true);
	onSelectedKeysChange.mockClear();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeRow(111)).toBeNull();
	expect(onSelectedKeysChange).not.toHaveBeenCalled();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeRow(111)).not.toBeNull();
	expect(rowCheckbox(111).checked).toBe(true);
	expect(onSelectedKeysChange).not.toHaveBeenCalled();
});

test('TL-10: перенос показывает позицию по четвертям строки и признак переноса у корня', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
		/>
	);

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'middle'));
	expect(rowOf(3).getAttribute('data-drop-position')).toBe('inside');
	expect(gridRoot().hasAttribute('data-dragging')).toBe(true);

	await moveTo(pointOnRow(3, 'top'));
	expect(rowOf(3).getAttribute('data-drop-position')).toBe('before');

	await moveTo(pointOnRow(3, 'bottom'));
	expect(rowOf(3).getAttribute('data-drop-position')).toBe('after');
	await cancelDrag();
});

test('TL-10: перенос в собственного потомка запрещён', async () => {
	const onDrop = vi.fn();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
			defaultExpandedKeys={[1]}
			onDrop={onDrop}
		/>
	);

	startDrag(valueOf(1));
	await moveTo(pointOnRow(11, 'middle'));
	expect(rowOf(11).hasAttribute('data-drop-denied')).toBe(true);

	pointerAt(window, 'pointerup');
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TL-10: canDrop false запрещает место и отменяет отпускание', async () => {
	const onDrop = vi.fn();
	const canDrop = (row: Row, target: Row) => row.id !== target.id && target.id !== 3;

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
			canDrop={canDrop}
			onDrop={onDrop}
		/>
	);

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'middle'));
	expect(rowOf(3).hasAttribute('data-drop-denied')).toBe(true);

	pointerAt(window, 'pointerup');
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TL-10: Escape отменяет перенос и снимает признак переноса', async () => {
	const onDrop = vi.fn();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
			onDrop={onDrop}
		/>
	);

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'middle'));
	expect(gridRoot().hasAttribute('data-dragging')).toBe(true);

	await userEvent.keyboard('{Escape}');
	await frames();
	expect(gridRoot().hasAttribute('data-dragging')).toBe(false);

	pointerAt(window, 'pointerup');
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TL-10: без draggable перенос не начинается', async () => {
	const onDrop = vi.fn();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			onDrop={onDrop}
		/>
	);

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'middle'));
	expect(gridRoot().hasAttribute('data-dragging')).toBe(false);
	expect(rowOf(3).hasAttribute('data-drop-position')).toBe(false);

	pointerAt(window, 'pointerup');
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TL-10: при включённой сортировке верхняя четверть даёт только позицию inside', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
			defaultSort={{ columnId: 'name', direction: SortDirection.Asc }}
		/>
	);

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'top'));
	expect(rowOf(3).getAttribute('data-drop-position')).toBe('inside');
	await cancelDrag();
});

test('TL-16: manualSort: пока страница сортирует, переносить можно только внутрь', async () => {
	await render(manualView(smallRows, {
		draggable: true,
		sort: { columnId: 'name', direction: SortDirection.Asc }
	}));

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'top'));
	expect(rowOf(3).getAttribute('data-drop-position')).toBe('inside');
	await cancelDrag();
});

test('TL-10: нажатие на стрелку и сдвиг не начинают перенос', async () => {
	const onDrop = vi.fn();

	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
			defaultExpandedKeys={[1]}
			onDrop={onDrop}
		/>
	);

	startDrag(toggleOf(1));
	await moveTo(pointOnRow(3, 'middle'));
	expect(gridRoot().hasAttribute('data-dragging')).toBe(false);
	expect(rowOf(3).hasAttribute('data-drop-position')).toBe(false);

	pointerAt(window, 'pointerup');
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TL-11: задержка над свёрнутой строкой раскрывает её', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
		/>
	);

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'middle'));
	await wait(300);
	expect(maybeRow(31)).toBeNull();
	await expect.poll(() => maybeRow(31) !== null, { timeout: 2000 }).toBe(true);
	expect(toggleOf(3).getAttribute('aria-expanded')).toBe('true');
	await cancelDrag();
});

test('TL-11: у нижнего края большое дерево прокручивается само', async () => {
	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={bigRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={300}
				defaultExpandedKeys={bigRootKeys}
				draggable
			/>
		</div>
	);
	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	const area = scroller();
	const rect = rectOf(area);

	startDrag(valueOf(1));
	pointerAt(window, 'pointermove', { clientX: rect.left + rect.width / 2, clientY: rect.bottom - 5 });
	await frames();
	await expect.poll(() => area.scrollTop, { timeout: 2000 }).toBeGreaterThan(0);
	await cancelDrag();
});

test('TL-12: перенос после строки сообщает onDrop, порядок меняет страница', async () => {
	const onDrop = vi.fn();
	const selectedKeys: readonly number[] = [2];
	const row2 = smallRows.find(({ id }) => id === 2);
	const row3 = smallRows.find(({ id }) => id === 3);
	const view = (rows: readonly Row[]) => (
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
			defaultExpandedKeys={[3]}
			selectedKeys={selectedKeys}
			onDrop={onDrop}
		/>
	);
	const screen = await render(view(smallRows));

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'bottom'));
	expect(rowOf(3).getAttribute('data-drop-position')).toBe('after');
	await dropDrag(valueOf(2));
	expect(onDrop).toHaveBeenCalledExactlyOnceWith({ row: row2, target: row3, position: 'after' });
	expect(keys()).toEqual(['1', '2', '3', '31', '99']);

	await screen.rerender(view(smallRows.map((row) => row.id === 2 ? { ...row, parentId: 3 } : row)));
	await frames();
	expect(rowOf(2).getAttribute('data-tree-level')).toBe('1');
	expect(rowOf(2).hasAttribute('data-selected')).toBe(true);
	expect(keys()).toEqual(['1', '3', '2', '31', '99']);
});

test('TL-12: запрет canDrop после наведения не даёт отпустить строку', async () => {
	const onDrop = vi.fn();
	const allow = () => true;
	const deny = () => false;
	type CanDrop = (row: Row, target: Row) => boolean;
	const view = (canDrop: CanDrop) => (
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			draggable
			canDrop={canDrop}
			onDrop={onDrop}
		/>
	);
	const screen = await render(view(allow));

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'middle'));
	expect(rowOf(3).getAttribute('data-drop-position')).toBe('inside');
	expect(rowOf(3).hasAttribute('data-drop-denied')).toBe(false);

	await screen.rerender(view(deny));
	await frames();
	expect(rowOf(3).hasAttribute('data-drop-denied')).toBe(true);
	pointerAt(window, 'pointerup');
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TL-13: без expandButtons кнопок раскрытия нет', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
		/>
	);

	expect(document.querySelectorAll('[data-level-action]')).toHaveLength(0);
});

test('TL-13: кнопки идут в заданном порядке, выключены без дела и раскрывают уровни', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			expandButtons
		/>
	);

	expect([...document.querySelectorAll<HTMLButtonElement>('[data-level-action]')]
		.map((button) => button.getAttribute('data-level-action'))).toEqual([
		'collapse-level',
		'collapse-all',
		'expand-level',
		'expand-all'
	]);
	expect(isExpandDisabled('collapse-level')).toBe(true);
	expect(isExpandDisabled('collapse-all')).toBe(true);
	expect(isExpandDisabled('expand-level')).toBe(false);
	expect(isExpandDisabled('expand-all')).toBe(false);

	await userEvent.click(expandButton('expand-level'));
	await frames();
	expect(maybeRow(11)).not.toBeNull();
	expect(maybeRow(31)).not.toBeNull();
	expect(maybeRow(111)).toBeNull();

	await userEvent.click(expandButton('expand-level'));
	await frames();
	expect(maybeRow(111)).not.toBeNull();
	expect(maybeRow(112)).not.toBeNull();
	expect(toggleOf(11).getAttribute('aria-expanded')).toBe('true');
	expect(isExpandDisabled('expand-level')).toBe(true);
});

test('TL-13: expand-all раскрывает всё, collapse-all сворачивает всё', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height='content'
			expandButtons
		/>
	);

	await userEvent.click(expandButton('expand-all'));
	await frames();
	expect(keys()).toEqual(['1', '11', '111', '112', '12', '2', '3', '31', '99']);
	expect(isExpandDisabled('expand-all')).toBe(true);

	await userEvent.click(expandButton('collapse-all'));
	await frames();
	expect(keys()).toEqual(['1', '2', '3', '99']);
	expect(toggleOf(1).getAttribute('aria-expanded')).toBe('false');
	expect(isExpandDisabled('collapse-all')).toBe(true);
	expect(isExpandDisabled('expand-all')).toBe(false);
});

test('TL-13: полоса с кнопками такая же, как у групп грида', async () => {
	await render(
		<div style={{ inlineSize: 700 }}>
			<DataGrid
				aria-label='Грид'
				columns={columns}
				rows={smallRows}
				getRowKey={getRowKey}
				query={{ page: 1, pageSize: 20, sort: null }}
				total={smallRows.length}
				onQueryChange={() => undefined}
				groupable
				height={200}
			/>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={smallRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={300}
				expandButtons
			/>
		</div>
	);

	const describe = (firstButton: Element) => {
		let actions = firstButton.parentElement;

		while (actions && actions.querySelectorAll('button').length < 4) {
			actions = actions.parentElement;
		}

		const bar = actions?.parentElement;

		if (!actions || !bar) {
			throw new Error('Полоса не найдена');
		}

		const { padding, backgroundColor, borderBlockEnd } = getComputedStyle(bar);
		const buttons = [...actions.querySelectorAll('button')];

		return {
			padding,
			backgroundColor,
			borderBlockEnd,
			height: rectOf(bar).height,
			end: rectOf(bar).right - rectOf(actions).right,
			icons: buttons.map((button) => button.querySelector('path')?.getAttribute('d')),
			borders: buttons.map((button) => getComputedStyle(button).borderTopWidth),
			sizes: buttons.map((button) => [rectOf(button).width, rectOf(button).height])
		};
	};
	const ofGrid = describe(page.getByRole('button', { name: 'Свернуть уровень' }).first().element());

	expect(ofGrid.icons).toHaveLength(4);
	expect(ofGrid.padding).not.toBe('0px');
	expect(describe(expandButton('collapse-level'))).toEqual(ofGrid);
});

test('TL-13: нажатая кнопка, которой стало нечего делать, не теряет фокус', async () => {
	await render(
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			expandButtons
		/>
	);

	await userEvent.click(expandButton('expand-all'));
	await frames();
	expect(isExpandDisabled('expand-all')).toBe(true);
	expect(document.activeElement).toBe(expandButton('expand-all'));
});

test('TL-14: правка в колонке дерева оставляет стрелку и отступ слева от поля', async () => {
	await render(<EditableTreeList/>);
	expect(page.getByRole('textbox', { name: 'Название' }).query()).toBeNull();

	await userEvent.click(valueOf(11));
	await expect.element(page.getByRole('textbox', { name: 'Название' })).toBeInTheDocument();
	const input = page.getByRole('textbox', { name: 'Название' }).element() as HTMLElement;
	const cell = cellOf(11, 'name');
	const toggle = toggleOf(11);

	expect(cell.querySelector('[data-tree-cell]')).not.toBeNull();
	expect(cell.contains(toggle)).toBe(true);
	expect(cell.contains(input)).toBe(true);
	expect(rectOf(input).left).toBeGreaterThan(rectOf(toggle).left);
});

test('TL-2: у листа нет признака раскрытия', async () => {
	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={smallRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				defaultExpandedKeys={[1]}
			/>
		</div>
	);
	await expect.poll(() => maybeRow(12) !== null).toBe(true);
	expect(rowOf(1).getAttribute('data-tree-expanded')).toBe('true');
	expect(rowOf(3).getAttribute('data-tree-expanded')).toBe('false');
	expect(rowOf(12).hasAttribute('data-tree-expanded')).toBe(false);
	expect(rowOf(2).hasAttribute('data-tree-expanded')).toBe(false);
});

const bigSelectedView = (selectedKeys: readonly number[]) => (
	<div style={{ inlineSize: 700 }}>
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={bigRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			defaultExpandedKeys={bigRootKeys}
			selectedKeys={selectedKeys}
		/>
	</div>
);

test('TL-6: тот же выбранный ключ в новом массиве не возвращает прокрутку', async () => {
	const screen = await render(bigSelectedView([lastLeafKey]));

	await expect.poll(() => maybeRow(lastLeafKey) !== null, { timeout: 3000 }).toBe(true);
	scroller().scrollTop = 0;
	await frames(5);
	await screen.rerender(bigSelectedView([lastLeafKey]));
	await frames(5);
	expect(scroller().scrollTop).toBe(0);
});

test('TL-6: после прокрутки к выбранной раскрытие и свёртывание туда не возвращают', async () => {
	await render(bigSelectedView([lastLeafKey]));
	await expect.poll(() => maybeRow(lastLeafKey) !== null, { timeout: 3000 }).toBe(true);
	scroller().scrollTop = 0;
	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => maybeRow(1001) === null).toBe(true);
	await frames(5);
	expect(scroller().scrollTop).toBeLessThan(500);
});

test('TL-5: во время загрузки с пустым rows прежние строки дерева остаются', async () => {
	const view = (rows: readonly Row[], loading: boolean) => (
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={rows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				defaultExpandedKeys={[1]}
				loading={loading}
			/>
		</div>
	);
	const screen = await render(view(smallRows, false));

	await expect.poll(() => keys()).toEqual(['1', '11', '12', '2', '3', '99']);
	await screen.rerender(view([], true));
	await frames();
	expect(keys()).toEqual(['1', '11', '12', '2', '3', '99']);
});

test('TL-5: новые массивы rows и колонки с теми же строками не перерисовывают ячейки', async () => {
	const renderName = vi.fn((row: Row) => row.name);
	const countedColumns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Название', cell: renderName },
		{ type: 'number', field: 'amount', title: 'Сумма' }
	];
	const view = (rows: readonly Row[]) => (
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={countedColumns}
				rows={rows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
			/>
		</div>
	);
	const screen = await render(view(smallRows));

	await expect.poll(() => keys().length).toBe(4);
	renderName.mockClear();
	await screen.rerender(view([...smallRows]));
	await frames();
	expect(renderName).not.toHaveBeenCalled();
});

test('TL-5: раскрытие не перерисовывает строки выше раскрытой', async () => {
	const renderName = vi.fn((row: Row) => row.name);
	const countedColumns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Название', cell: renderName },
		{ type: 'number', field: 'amount', title: 'Сумма' }
	];

	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={countedColumns}
				rows={smallRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
			/>
		</div>
	);
	await expect.poll(() => keys().length).toBe(4);
	renderName.mockClear();
	await userEvent.click(toggleOf(3));
	await expect.poll(() => keys()).toEqual(['1', '2', '3', '31', '99']);
	// строки ниже сдвигаются и перерисовываются, как у групп грида
	const ids = renderName.mock.calls.map(([row]) => row.id);

	expect(ids).not.toContain(1);
	expect(ids).not.toContain(2);
	expect(ids).toContain(31);
});

test('TL-2: закреплённая колонка стоит первой, и дерево рисуется в ней', async () => {
	const pinnedColumns: Array<DataColumn<Row>> = [
		{ type: 'text', field: 'name', title: 'Название' },
		{ type: 'number', field: 'amount', title: 'Сумма', pinned: true }
	];

	await render(
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={pinnedColumns}
				rows={smallRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
			/>
		</div>
	);
	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	expect(columnIndex('amount')).toBe(0);
	expect(cellOf(1, 'amount').querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(cellOf(1, 'name').querySelector('[data-tree-toggle]')).toBeNull();
});

test('TL-6: снятие отметки, после которого осталась одна строка, не прокручивает к ней', async () => {
	function Page() {
		const [selected, setSelected] = useState<readonly RowKey[]>([1, lastLeafKey]);

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={bigRows}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={300}
					defaultExpandedKeys={bigRootKeys}
					massSelection
					selectedKeys={selected}
					onSelectedKeysChange={setSelected}
				/>
			</div>
		);
	}

	await render(<Page/>);
	await expect.poll(() => maybeRow(1) !== null).toBe(true);
	scroller().scrollTop = scroller().scrollHeight;
	await expect.poll(() => maybeRow(lastLeafKey) !== null, { timeout: 3000 }).toBe(true);
	await frames(5);
	const before = scroller().scrollTop;

	await userEvent.click(rowCheckbox(lastLeafKey));
	await frames(5);
	expect(rowCheckbox(lastLeafKey).checked).toBe(false);
	expect(scroller().scrollTop).toBe(before);
});

test('TL-14: Tab из поля в колонке дерева не попадает на стрелку той же строки', async () => {
	await render(<EditableTreeList/>);
	await userEvent.click(valueOf(1));
	await expect.element(page.getByRole('textbox', { name: 'Название' })).toBeInTheDocument();
	expect(document.activeElement?.tagName).toBe('INPUT');
	expect(cellOf(1, 'name').querySelector('button')).toBeNull();
	await userEvent.keyboard('{Tab}');
	await frames();
	expect(document.activeElement?.tagName).not.toBe('BUTTON');
});

const draggableView = (props: Partial<TreeListProps<Row>> = {}) => (
	<div style={{ inlineSize: 700 }}>
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={smallRows}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={300}
			draggable
			{...props}
		/>
	</div>
);

test('TL-10: с draggable обычный клик выбирает строку', async () => {
	await render(draggableView());

	await userEvent.click(valueOf(2));
	await frames();
	expect(rowOf(2).hasAttribute('data-selected')).toBe(true);
});

test('TL-10: пока строку несут, текст под указателем не выделяется', async () => {
	await render(draggableView());
	const value = valueOf(2);
	const start = () => {
		const event = new Event('selectstart', { bubbles: true, cancelable: true });

		value.dispatchEvent(event);

		return event.defaultPrevented;
	};

	expect(start()).toBe(false);
	pointerAt(value, 'pointerdown', centerOf(value));
	expect(start()).toBe(true);
	pointerAt(window, 'pointerup');
	expect(start()).toBe(false);
});

test('TL-10: после прокрутки колесом строка встаёт туда, где стоит указатель', async () => {
	const onDrop = vi.fn<(event: TreeListDropEvent<Row>) => void>();

	await render(draggableView({ rows: bigRows, onDrop }));
	const point = pointOnRow(4, 'middle');

	startDrag(valueOf(2));
	await moveTo(point);
	expect(rowOf(4).getAttribute('data-drop-position')).toBe('inside');
	scroller().scrollTop = 600;
	await frames(5);
	const under = document.elementFromPoint(point.clientX, point.clientY)?.closest('tr')?.getAttribute('data-tree-key');

	expect(under).not.toBe('4');
	expect(rowOf(Number(under)).hasAttribute('data-drop-position')).toBe(true);
	pointerAt(window, 'pointerup', point);
	await frames();
	expect(String(onDrop.mock.lastCall?.[0].target.id)).toBe(under);
});

const finger = { pointerType: 'touch' };

test('TL-10: свайп пальцем прокручивает таблицу, а не начинает перенос', async () => {
	await render(draggableView());
	const start = centerOf(valueOf(2));

	pointerAt(valueOf(2), 'pointerdown', { ...start, ...finger });
	pointerAt(window, 'pointermove', { clientX: start.clientX, clientY: start.clientY + 20, ...finger });
	const move = new Event('touchmove', { bubbles: true, cancelable: true });

	valueOf(2).dispatchEvent(move);
	expect(move.defaultPrevented).toBe(false);
	await wait(400);
	expect(document.querySelector('[data-tree-ghost]')).toBeNull();
	expect(gridRoot().hasAttribute('data-dragging')).toBe(false);
	pointerAt(window, 'pointerup', finger);
});

test('TL-10: пальцем строку берут удержанием и несут, страница в это время не прокручивается', async () => {
	const onDrop = vi.fn<(event: TreeListDropEvent<Row>) => void>();

	await render(draggableView({ onDrop }));
	const start = centerOf(valueOf(2));

	pointerAt(valueOf(2), 'pointerdown', { ...start, ...finger });
	pointerAt(window, 'pointermove', { clientX: start.clientX + 5, clientY: start.clientY, ...finger });
	expect(document.querySelector('[data-tree-ghost]')).toBeNull();
	await expect.poll(() => gridRoot().hasAttribute('data-dragging'), { timeout: 2000 }).toBe(true);
	const move = new Event('touchmove', { bubbles: true, cancelable: true });

	valueOf(2).dispatchEvent(move);
	expect(move.defaultPrevented).toBe(true);
	pointerAt(window, 'pointermove', { ...pointOnRow(3, 'middle'), ...finger });
	await frames();
	pointerAt(window, 'pointerup', { ...pointOnRow(3, 'middle'), ...finger });
	expect(onDrop.mock.lastCall?.[0]).toMatchObject({ row: { id: 2 }, target: { id: 3 }, position: 'inside' });
});

test('TL-10: удержание пальца не выделяет текст', async () => {
	const screen = await render(draggableView());

	expect(getComputedStyle(valueOf(2)).userSelect).toBe('none');
	await screen.rerender(draggableView({ draggable: false }));
	expect(getComputedStyle(valueOf(2)).userSelect).not.toBe('none');
});

const longPress = () => {
	const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ...centerOf(valueOf(2)) });

	valueOf(2).dispatchEvent(event);

	return event;
};

test('TL-10: палец держат на месте дальше: открывается меню строки, перенос отменяется', async () => {
	await render(draggableView({ rowMenu: () => <Menu.Item>Изменить</Menu.Item> }));

	pointerAt(valueOf(2), 'pointerdown', { ...centerOf(valueOf(2)), ...finger });
	await expect.poll(() => gridRoot().hasAttribute('data-dragging'), { timeout: 2000 }).toBe(true);
	longPress();
	await expect.element(page.getByRole('menuitem', { name: 'Изменить' })).toBeInTheDocument();
	expect(gridRoot().hasAttribute('data-dragging')).toBe(false);
	pointerAt(window, 'pointerup', finger);
});

test('TL-10: без меню строки и после сдвига долгое нажатие перенос не прерывает', async () => {
	const onContextMenu = vi.fn();
	const screen = await render(draggableView());

	pointerAt(valueOf(2), 'pointerdown', { ...centerOf(valueOf(2)), ...finger });
	await expect.poll(() => gridRoot().hasAttribute('data-dragging'), { timeout: 2000 }).toBe(true);
	expect(longPress().defaultPrevented).toBe(true);
	expect(gridRoot().hasAttribute('data-dragging')).toBe(true);
	await screen.rerender(draggableView({ features: [{ onRowContextMenu: onContextMenu }] }));
	pointerAt(window, 'pointermove', { ...pointOnRow(3, 'middle'), ...finger });
	expect(longPress().defaultPrevented).toBe(true);
	expect(onContextMenu).not.toHaveBeenCalled();
	expect(gridRoot().hasAttribute('data-dragging')).toBe(true);
	await cancelDrag();
});

test('TL-10: строка, которую несут, остаётся в разметке, когда таблицу прокрутили', async () => {
	await render(draggableView({ rows: bigRows }));
	startDrag(valueOf(2));
	await frames();
	scroller().scrollTop = 2000;
	await frames(5);
	expect(maybeRow(5)).toBeNull();
	expect(maybeRow(2)).not.toBeNull();
	await cancelDrag();
	expect(maybeRow(2)).toBeNull();
});

test('TL-11: свёрнутая строка раскрывается, даже если класть в неё саму нельзя', async () => {
	await render(draggableView({ canDrop: (_row, target) => target.id === 31 }));

	startDrag(valueOf(2));
	await moveTo(pointOnRow(3, 'middle'));
	expect(rowOf(3).hasAttribute('data-drop-denied')).toBe(true);
	await expect.poll(() => maybeRow(31) !== null, { timeout: 2000 }).toBe(true);
	await cancelDrag();
});

test('TL-11: своя свёрнутая ветка под указателем не раскрывается', async () => {
	await render(draggableView());

	startDrag(valueOf(1));
	await wait(700);
	expect(maybeRow(11)).toBeNull();
	await cancelDrag();
});

test('TL-5: добавление, удаление и перечитывание строк не сбивают прокрутку', async () => {
	const view = (rows: readonly Row[], loading = false) => draggableView({ rows, loading, draggable: false });
	const screen = await render(view(bigRows));

	scroller().scrollTop = 1000;
	await frames(5);
	await screen.rerender(view(bigRows.filter(({ id }) => id !== 90)));
	await frames(5);
	expect(scroller().scrollTop).toBe(1000);
	await screen.rerender(view([], true));
	await frames(5);
	expect(scroller().scrollTop).toBe(1000);
	await screen.rerender(view(bigRows));
	await frames(5);
	expect(scroller().scrollTop).toBe(1000);
});

test('TL-6: клик по строке, видной у края наполовину, таблицу не сдвигает', async () => {
	const onSelectedKeysChange = vi.fn();

	function Page() {
		const [selected, setSelected] = useState<readonly RowKey[]>([]);

		return draggableView({
			rows: bigRows,
			draggable: false,
			selectedKeys: selected,
			onSelectedKeysChange: (next) => {
				onSelectedKeysChange(next);
				setSelected(next);
			}
		});
	}

	await render(<Page/>);
	const bottom = rectOf(scroller()).bottom;
	const last = () => lines().find((line) => rectOf(line).top < bottom && rectOf(line).bottom > bottom);

	scroller().scrollTop = 205;
	await frames(5);
	const cut = last();

	expect(cut).toBeDefined();
	const before = scroller().scrollTop;

	cut?.cells[1]?.click();
	await frames(5);
	expect(onSelectedKeysChange).toHaveBeenCalledExactlyOnceWith([Number(cut?.dataset.treeKey)]);
	expect(last()?.dataset.treeKey).toBe(cut?.dataset.treeKey);
	expect(scroller().scrollTop).toBe(before);
});

const hiddenKey = 50 * 1000 + 1;
const hiddenView = (selectedKeys: readonly RowKey[]) =>
	draggableView({ rows: bigRows, draggable: false, selectedKeys, expandButtons: true });

test('TL-6: выбор сняли, и раскрытие ветки к прежней строке не прокручивает', async () => {
	const view = (selectedKeys: readonly RowKey[], expandedKeys: readonly number[]) =>
		draggableView({ rows: bigRows, draggable: false, selectedKeys, expandedKeys });
	const screen = await render(view([hiddenKey], []));

	await frames();
	await screen.rerender(view([], []));
	await frames();
	await screen.rerender(view([], [1, 50]));
	await frames(5);
	expect(maybeRow(1001)).not.toBeNull();
	expect(scroller().scrollTop).toBe(0);
});

test('TL-6: выбранная строка спрятана, человек сам раскрыл ветки: таблица не прыгает, фокус на кнопке', async () => {
	await render(hiddenView([hiddenKey]));
	await frames();
	await userEvent.click(expandButton('expand-all'));
	await frames(5);
	expect(maybeRow(1001)).not.toBeNull();
	expect(scroller().scrollTop).toBe(0);
	expect(document.activeElement).toBe(expandButton('expand-all'));
});

test('TL-6: страница раскрыла путь позже, чем выбрала строку: таблица прокручивается к ней', async () => {
	const view = (expandedKeys: readonly number[]) => draggableView({
		rows: bigRows,
		draggable: false,
		selectedKeys: [hiddenKey],
		expandedKeys
	});
	const screen = await render(view([]));

	await frames();
	await screen.rerender(view([50]));
	await expect.poll(() => maybeRow(hiddenKey) !== null, { timeout: 2000 }).toBe(true);
	expect(scroller().scrollTop).toBeGreaterThan(0);
});

test('TL-2: крупный шаг темы не сжимает отступ, пока значению хватает места', async () => {
	await render(
		<div style={{ 'inlineSize': 800, '--autobus-space': '6px' } as CSSProperties}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={smallRows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				defaultExpandedKeys={[1]}
				height={400}
			/>
		</div>
	);

	expect(rectOf(valueOf(11)).left - rectOf(valueOf(1)).left).toBe(36);
});

test('TL-2: в узкой колонке на глубоких уровнях значению остаётся место', async () => {
	const deepRows: Row[] = Array.from({ length: 8 }, (_, index) => ({
		id: index + 1,
		parentId: index || null,
		name: 'Статья расходов',
		amount: 1,
		day: null
	}));

	await render(draggableView({
		rows: deepRows,
		columns: [
			{ type: 'text', field: 'name', title: 'Название', width: 120, stretch: false },
			{ id: 'note', title: 'Заметка', cell: () => '—' }
		],
		draggable: false,
		height: 'content',
		defaultExpandedKeys: deepRows.map(({ id }) => id)
	}));

	const widths = deepRows.map(({ id }) => rectOf(valueOf(id)).width);

	expect(Math.min(...widths)).toBeGreaterThanOrEqual(48);
	expect(rectOf(rowOf(8)).height).toBeLessThan(150);
});

test('TL-13: «Свернуть уровень» недоступна, когда раскрыты только строки внутри свёрнутой ветки', async () => {
	await render(draggableView({ draggable: false, expandButtons: true, defaultExpandedKeys: [11] }));

	expect(isExpandDisabled('collapse-level')).toBe(true);
	await userEvent.click(toggleOf(1));
	await frames();
	expect(isExpandDisabled('collapse-level')).toBe(false);
});

test('TL-10: текст, выделенный в другом месте страницы, не мешает выбрать строку', async () => {
	await render(
		<>
			<p>Выделенный текст над таблицей</p>
			{draggableView()}
		</>
	);
	const text = page.getByText('Выделенный текст над таблицей').element();

	document.getSelection()?.selectAllChildren(text);
	expect(document.getSelection()?.isCollapsed).toBe(false);
	await userEvent.click(valueOf(2));
	await frames();
	expect(rowOf(2).hasAttribute('data-selected')).toBe(true);
	document.getSelection()?.removeAllRanges();
});
