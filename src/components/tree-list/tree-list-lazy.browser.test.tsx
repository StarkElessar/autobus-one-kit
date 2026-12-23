import '#styles/tokens.css';

import { act, type Dispatch, type SetStateAction, StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import type { DataColumn } from '../grid';

import { TreeList } from '.';

interface PromiseResolvers<T> {
	promise: Promise<T>;
	resolve: (value: T | PromiseLike<T>) => void;
	reject: (reason?: unknown) => void;
}

declare global {
	interface PromiseConstructor {
		withResolvers<T>(): PromiseResolvers<T>;
	}
}

interface Row {
	id: number;
	parentId: number | null;
	name: string;
	amount: number;
}

const getRowKey = (row: Row) => row.id;
const getParentKey = (row: Row) => row.parentId;

const columns: Array<DataColumn<Row>> = [
	{ type: 'text', field: 'name', title: 'Название' },
	{ type: 'number', field: 'amount', title: 'Сумма' }
];

const makeRows = (): Row[] => [
	{ id: 1, parentId: null, name: 'Отдел', amount: 1 },
	{ id: 2, parentId: null, name: 'Сосед', amount: 2 }
];

const childRows = (parentId: number): Row[] => [
	{ id: parentId * 10 + 1, parentId, name: 'Группа 1', amount: 11 },
	{ id: parentId * 10 + 2, parentId, name: 'Группа 2', amount: 12 }
];

const findRow = (rows: readonly Row[], key: number) => {
	const row = rows.find(({ id }) => id === key);

	if (!row) {
		throw new Error(`Строка ${String(key)} не найдена`);
	}

	return row;
};

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const wait = (ms: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, ms);
});

const table = () => page.getByRole('table', { name: 'Структура' }).element() as HTMLTableElement;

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

const loaderOf = (key: number) => {
	const loader = toggleOf(key).querySelector<HTMLElement>('[data-tree-loader]');

	if (!loader) {
		throw new Error(`Индикатор строки ${String(key)} не найден`);
	}

	return loader;
};

const valueOf = (key: number) => {
	const value = rowOf(key).querySelector<HTMLElement>('[data-tree-value]');

	if (!value) {
		throw new Error(`Значение строки ${String(key)} не найдено`);
	}

	return value;
};

const rectOf = (element: Element) => element.getBoundingClientRect();

const expandButton = (action: string) => {
	const button = document.querySelector<HTMLButtonElement>(`[data-level-action="${action}"]`);

	if (!button) {
		throw new Error(`Кнопка ${action} не найдена`);
	}

	return button;
};

const isExpandDisabled = (action: string) => expandButton(action).getAttribute('aria-disabled') === 'true';

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('TL-15: стрелка у незагруженной строки, раскрытие просит детей один раз с самой строкой, дети встают под родителем', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeRows();
	const row1 = findRow(initial, 1);
	const children = childRows(1);
	let applyRows: Dispatch<SetStateAction<Row[]>> = () => undefined;
	const hasChildren = (row: Row) => row.id === 1;
	const onLoadChildren = vi.fn((_row: Row) => {
		applyRows((rows) => [...rows, ...children]);

		return pending.promise;
	});

	function Page() {
		const [rows, setRows] = useState<Row[]>(initial);
		applyRows = setRows;

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={rows}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={400}
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
				/>
			</div>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);

	expect(rowOf(1).querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(rowOf(2).querySelector('[data-tree-toggle]')).toBeNull();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(row1);
	pending.resolve();
	await expect.poll(() => maybeRow(11) !== null).toBe(true);
	expect(keys()).toEqual(['1', '11', '12', '2']);
	expect(rowOf(1).getAttribute('data-tree-expanded')).toBe('true');
	await frames();
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('TL-15: во время загрузки виден индикатор и data-tree-loading, значение не сдвигается, другие строки раскрываются', async () => {
	const pending = Promise.withResolvers<void>();
	const initial: Row[] = [
		{ id: 1, parentId: null, name: 'Отдел', amount: 1 },
		{ id: 2, parentId: null, name: 'Раздел', amount: 2 },
		{ id: 21, parentId: 2, name: 'Группа', amount: 21 }
	];
	const children = childRows(1);
	let applyRows: Dispatch<SetStateAction<Row[]>> = () => undefined;
	const hasChildren = (row: Row) => row.id === 1;
	const onLoadChildren = vi.fn((_row: Row) => {
		applyRows((rows) => [...rows, ...children]);

		return pending.promise;
	});

	function Page() {
		const [rows, setRows] = useState<Row[]>(initial);
		applyRows = setRows;

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={rows}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={400}
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
				/>
			</div>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	const beforeLeft = rectOf(valueOf(1)).left;

	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(loaderOf(1)).not.toBeNull();
	expect(rowOf(1).getAttribute('data-tree-loading')).toBe('true');
	expect(Math.abs(rectOf(valueOf(1)).left - beforeLeft)).toBeLessThanOrEqual(1);
	expect(rowOf(1).getAttribute('data-tree-expanded')).toBe('true');
	await userEvent.click(toggleOf(2));
	await expect.poll(() => maybeRow(21) !== null).toBe(true);
	expect(rowOf(2).getAttribute('data-tree-expanded')).toBe('true');
	expect(rowOf(1).getAttribute('data-tree-loading')).toBe('true');
	expect(loaderOf(1)).not.toBeNull();
	pending.resolve();
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]') === null).toBe(true);
	expect(rowOf(1).getAttribute('data-tree-loading')).not.toBe('true');
});

test('TL-15: отказ сворачивает строку, следующее раскрытие просит снова', async () => {
	const first = Promise.withResolvers<void>();
	const second = Promise.withResolvers<void>();
	let requests = 0;
	const initial = makeRows();
	const row1 = findRow(initial, 1);
	const hasChildren = (row: Row) => row.id === 1;
	const onLoadChildren = vi.fn((_row: Row) => {
		requests += 1;

		return requests === 1 ? first.promise : second.promise;
	});

	void first.promise.catch(() => undefined);

	function Page() {
		const [rows] = useState<Row[]>(initial);

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={rows}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={400}
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
				/>
			</div>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	first.reject(new Error('Не удалось загрузить детей'));
	await expect.poll(() => rowOf(1).getAttribute('data-tree-expanded')).toBe('false');
	expect(toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	expect(rowOf(1).getAttribute('data-tree-loading')).not.toBe('true');
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	expect(onLoadChildren.mock.calls[1]?.[0]).toBe(row1);
	expect(rowOf(1).getAttribute('data-tree-expanded')).toBe('true');
});

test('TL-15: 1000 раскрытых через defaultExpandedKeys незагруженных корней просят меньше 60 детей сразу', async () => {
	const pending = Promise.withResolvers<void>();
	const rows: Row[] = Array.from({ length: 1000 }, (_, index) => ({
		id: index + 1,
		parentId: null,
		name: `Раздел ${String(index + 1)}`,
		amount: index + 1
	}));
	const expandedKeys = rows.map(getRowKey);
	const hasChildren = () => true;
	const onLoadChildren = vi.fn<(node: Row) => Promise<unknown>>(() => pending.promise);

	function Page() {
		const [data] = useState<Row[]>(rows);

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={data}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={300}
					defaultExpandedKeys={expandedKeys}
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
				/>
			</div>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBeGreaterThan(0);
	expect(onLoadChildren.mock.calls.length).toBeLessThan(60);
	await frames();
	expect(onLoadChildren.mock.calls.length).toBeLessThan(60);
});

test('TL-15: expandButtons «Развернуть уровень» доступна, когда все корни не загружены', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeRows();
	const hasChildren = () => true;
	const onLoadChildren = vi.fn<(node: Row) => Promise<unknown>>(() => pending.promise);

	function Page() {
		const [rows] = useState<Row[]>(initial);

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={rows}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={400}
					expandButtons
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
				/>
			</div>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);

	expect(isExpandDisabled('expand-level')).toBe(false);
	await userEvent.click(expandButton('expand-level'));
	await expect.poll(() => rowOf(1).getAttribute('data-tree-expanded')).toBe('true');
	await expect.poll(() => onLoadChildren.mock.calls.length).toBeGreaterThan(0);
});

test('TL-15: сортировка по колонке во время загрузки второй раз не просит детей', async () => {
	const pending = Promise.withResolvers<void>();
	const initial: Row[] = [
		{ id: 1, parentId: null, name: 'Бета', amount: 1 },
		{ id: 2, parentId: null, name: 'Альфа', amount: 2 }
	];
	const children = childRows(1);
	let applyRows: Dispatch<SetStateAction<Row[]>> = () => undefined;
	const hasChildren = (row: Row) => row.id === 1;
	const onLoadChildren = vi.fn((_row: Row) => {
		applyRows((rows) => [...rows, ...children]);

		return pending.promise;
	});

	function Page() {
		const [rows, setRows] = useState<Row[]>(initial);
		applyRows = setRows;

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={rows}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={400}
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
				/>
			</div>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await userEvent.click(page.getByRole('button', { name: 'Название', exact: true }));
	await expect.poll(() => keys()[0]).toBe('2');
	expect(rowOf(1).getAttribute('data-tree-loading')).toBe('true');
	await wait(150);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('TL-15: после перечитывания rows без детей раскрытая строка просит детей снова', async () => {
	const resolvers: Array<() => void> = [];
	const initial = makeRows();
	const row1 = findRow(initial, 1);
	const children = childRows(1);
	let applyRows: Dispatch<SetStateAction<Row[]>> = () => undefined;
	const hasChildren = (row: Row) => row.id === 1;
	const onLoadChildren = vi.fn((_row: Row) => {
		const pending = Promise.withResolvers<void>();

		resolvers.push(() => {
			pending.resolve();
		});
		applyRows((rows) => [...rows, ...children]);

		return pending.promise;
	});

	function Page() {
		const [rows, setRows] = useState<Row[]>(initial);
		applyRows = setRows;

		return (
			<div style={{ inlineSize: 700 }}>
				<TreeList
					aria-label='Структура'
					columns={columns}
					rows={rows}
					getRowKey={getRowKey}
					getParentKey={getParentKey}
					height={400}
					defaultExpandedKeys={[1]}
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
				/>
			</div>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(row1);
	resolvers[0]?.();
	await expect.poll(() => maybeRow(11) !== null).toBe(true);
	act(() => {
		applyRows(() => initial);
	});
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	expect(onLoadChildren.mock.calls[1]?.[0]).toBe(row1);
	expect(rowOf(1).getAttribute('data-tree-expanded')).toBe('true');
});

test('TL-15: при loading строка детей не просит, после него просит один раз и занята, пока её не свернут', async () => {
	const pending = Promise.withResolvers<void>();
	const rows = makeRows();
	const onLoadChildren = vi.fn<(row: Row) => Promise<unknown>>(() => pending.promise);
	const list = (loading: boolean) => (
		<div style={{ inlineSize: 700 }}>
			<TreeList
				aria-label='Структура'
				columns={columns}
				rows={rows}
				getRowKey={getRowKey}
				getParentKey={getParentKey}
				height={400}
				hasChildren={(row) => row.id === 1}
				onLoadChildren={onLoadChildren}
				defaultExpandedKeys={[1]}
				loading={loading}
			/>
		</div>
	);
	const screen = await render(list(true));

	await wait(150);
	expect(maybeRow(1)).not.toBeNull();
	expect(onLoadChildren).not.toHaveBeenCalled();
	await screen.rerender(list(false));
	await expect.poll(() => rowOf(1).getAttribute('aria-busy')).toBe('true');
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => rowOf(1).hasAttribute('aria-busy')).toBe(false);
	expect(toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
});

test('TL-15: rows перечитали, пришёл прежний ответ: раскрытая строка просит детей снова', async () => {
	const first = Promise.withResolvers<void>();
	const onLoadChildren = vi.fn<(row: Row) => Promise<unknown>>(() => first.promise);
	const tree = (loading: boolean) => (
		<TreeList
			aria-label='Структура'
			columns={columns}
			rows={makeRows()}
			getRowKey={getRowKey}
			getParentKey={getParentKey}
			height={400}
			defaultExpandedKeys={[1]}
			hasChildren={(row) => row.id === 1}
			onLoadChildren={onLoadChildren}
			loading={loading}
		/>
	);
	const screen = await render(tree(false));

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await screen.rerender(tree(true));
	await screen.rerender(tree(false));
	first.resolve();
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});
