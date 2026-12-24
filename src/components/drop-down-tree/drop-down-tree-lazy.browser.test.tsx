import '#styles/tokens.css';

import { type Dispatch, type ReactNode, type SetStateAction, StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import type { TreeKey } from '../tree-view';

import { DropDownTree } from './index';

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

interface Place {
	id: number;
	name: string;
	children?: Place[];
}

const getKey = (node: Place) => node.id;
const getChildren = (node: Place) => node.children;
const getText = (node: Place) => node.name;

const makePlaces = (): Place[] => [
	{ id: 1, name: 'Ветка' },
	{ id: 2, name: 'Сосед' }
];

const childPlaces = (parentId: number): Place[] => [
	{ id: parentId * 10 + 1, name: 'Первый' },
	{ id: parentId * 10 + 2, name: 'Второй' }
];

const findNodeOrNull = (data: readonly Place[], key: number): Place | null => {
	for (const node of data) {
		if (getKey(node) === key) {
			return node;
		}

		if (node.children) {
			const found = findNodeOrNull(node.children, key);

			if (found) {
				return found;
			}
		}
	}

	return null;
};

const nodeByKey = (data: readonly Place[], key: number) => {
	const node = findNodeOrNull(data, key);

	if (!node) {
		throw new Error(`Узел ${String(key)} не найден`);
	}

	return node;
};

const withChildren = (data: readonly Place[], key: number, children: Place[]): Place[] => data.map((node) => {
	if (node.id === key) {
		return { ...node, children };
	}

	if (!node.children) {
		return node;
	}

	return { ...node, children: withChildren(node.children, key, children) };
});

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const wait = (ms: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, ms);
});

const shell = (children: ReactNode) => (
	<StrictMode>
		<form
			style={{ inlineSize: 240 }}
			onSubmit={(event) => {
				event.preventDefault();
			}}
		>
			{children}
		</form>
	</StrictMode>
);

const field = () => page.getByRole('combobox');
const listBox = () => page.getByRole('tree');
const summary = () => document.querySelector<HTMLElement>('[data-summary]')?.textContent;
const treeItems = () => [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')];
const maybeItem = (key: TreeKey) => document.querySelector<HTMLElement>(
	`[role="treeitem"][data-key="${String(key)}"]`
);
const item = (key: TreeKey) => {
	const element = maybeItem(key);

	if (!element) {
		throw new Error(`Узел ${String(key)} не найден`);
	}

	return element;
};
const itemKeys = () => treeItems().map((element) => element.getAttribute('data-key'));
const selectedKeys = () => treeItems()
	.filter((element) => element.hasAttribute('data-selected') || element.getAttribute('aria-selected') === 'true')
	.map((element) => element.getAttribute('data-key'));
const textOf = (key: TreeKey) => {
	const element = item(key).querySelector<HTMLElement>('[data-tree-text]');

	if (!element) {
		throw new Error(`Текст узла ${String(key)} не найден`);
	}

	return element;
};
const textLeft = (key: TreeKey) => textOf(key).getBoundingClientRect().left;
const toggleOf = (key: TreeKey) => {
	const element = item(key).querySelector<HTMLElement>('[data-tree-toggle]');

	if (!element) {
		throw new Error(`Стрелка узла ${String(key)} не найдена`);
	}

	return element;
};
const loaderOf = (key: TreeKey) => {
	const loader = toggleOf(key).querySelector<HTMLElement>('[data-tree-loader]');

	if (!loader) {
		throw new Error(`Индикатор узла ${String(key)} не найден`);
	}

	return loader;
};
const checkOf = (key: TreeKey) => {
	const element = item(key).querySelector<HTMLElement>('[data-tree-check]');

	if (!element) {
		throw new Error(`Флажок узла ${String(key)} не найден`);
	}

	return element;
};
const activeElement = () => document.getElementById(
	(field().element() as HTMLInputElement).getAttribute('aria-activedescendant') ?? ''
);
const activeKey = () => activeElement()?.getAttribute('data-key') ?? null;
const press = (keys: string) => userEvent.keyboard(keys);

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await page.viewport(1000, 800);
});

test('DR-15: клик по стрелке незагруженного узла просит детей один раз, список открыт, значение прежнее, ребёнок выбирается', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makePlaces();
	const node1 = nodeByKey(initial, 1);
	const children = childPlaces(1);
	const child11 = nodeByKey(children, 11);
	let applyData: Dispatch<SetStateAction<Place[]>> = () => undefined;
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn((node: Place) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});
	const onValueChange = vi.fn<(value: TreeKey | null, node: Place | null) => void>();

	function Page() {
		const [data, setData] = useState<Place[]>(initial);
		applyData = setData;

		return (
			<DropDownTree
				aria-label='Регион'
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onValueChange={onValueChange}
			/>
		);
	}

	await render(shell(<Page/>));
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await expect.element(field()).toHaveValue('');
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).not.toHaveBeenCalled();
	pending.resolve();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(maybeItem(12)).not.toBeNull();
	await expect.element(listBox()).toBeVisible();
	await userEvent.click(textOf(11));
	await expect.poll(() => onValueChange.mock.calls.length).toBe(1);
	expect(onValueChange).toHaveBeenLastCalledWith(11, child11);
	await expect.element(field()).toHaveValue('Первый');
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('DR-15: закрытый список с defaultExpandedKeys ничего не просит, после открытия просит детей', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makePlaces();
	const node1 = nodeByKey(initial, 1);
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => pending.promise);

	function Page() {
		const [data] = useState<Place[]>(initial);

		return (
			<DropDownTree
				aria-label='Регион'
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				defaultExpandedKeys={[1]}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(shell(<Page/>));
	await wait(150);
	expect(onLoadChildren).not.toHaveBeenCalled();
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	await frames();
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('DR-15: клавиша вправо раскрывает незагруженный узел и просит детей', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makePlaces();
	const node1 = nodeByKey(initial, 1);
	const children = childPlaces(1);
	let applyData: Dispatch<SetStateAction<Place[]>> = () => undefined;
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn((node: Place) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});

	function Page() {
		const [data, setData] = useState<Place[]>(initial);
		applyData = setData;

		return (
			<DropDownTree
				aria-label='Регион'
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(shell(<Page/>));
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await press('{ArrowDown}');
	await expect.poll(activeKey).toBe('1');
	await press('{ArrowRight}');
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	await expect.poll(() => item(1).getAttribute('aria-expanded')).toBe('true');
	expect(activeKey()).toBe('1');
	pending.resolve();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
});

test('DR-15: во время загрузки виден индикатор и aria-busy, левый край текста прежний', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makePlaces();
	const children = childPlaces(1);
	let applyData: Dispatch<SetStateAction<Place[]>> = () => undefined;
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn((node: Place) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});

	function Page() {
		const [data, setData] = useState<Place[]>(initial);
		applyData = setData;

		return (
			<DropDownTree
				aria-label='Регион'
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(shell(<Page/>));
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	const beforeLeft = textLeft(1);
	const toggleBefore = toggleOf(1);

	await userEvent.click(toggleBefore);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(toggleOf(1)).toBe(toggleBefore);
	expect(loaderOf(1)).not.toBeNull();
	expect(item(1).getAttribute('aria-busy')).toBe('true');
	expect(Math.abs(textLeft(1) - beforeLeft)).toBeLessThanOrEqual(1);
	pending.resolve();
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]') === null).toBe(true);
	expect(item(1).getAttribute('aria-busy')).not.toBe('true');
	expect(maybeItem(11)).not.toBeNull();
});

test('DR-15: отказ сворачивает узел, следующее раскрытие просит снова', async () => {
	const first = Promise.withResolvers<void>();
	const second = Promise.withResolvers<void>();
	let requests = 0;
	const initial = makePlaces();
	const node1 = nodeByKey(initial, 1);
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => {
		requests += 1;

		return requests === 1 ? first.promise : second.promise;
	});

	void first.promise.catch(() => undefined);

	function Page() {
		const [data] = useState<Place[]>(initial);

		return (
			<DropDownTree
				aria-label='Регион'
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(shell(<Page/>));
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	first.reject(new Error('Не удалось загрузить детей'));
	await expect.poll(() => item(1).getAttribute('aria-expanded')).toBe('false');
	expect(toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	expect(item(1).getAttribute('aria-busy')).not.toBe('true');
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	expect(onLoadChildren.mock.calls[1]?.[0]).toBe(node1);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
});

test('DR-15: поиск находит только загруженное и не просит детей, найденный незагруженный узел раскрывается стрелкой', async () => {
	const pending = Promise.withResolvers<void>();
	const initial: Place[] = [
		{ id: 1, name: 'Ветка' },
		{ id: 2, name: 'Город' }
	];
	const children: Place[] = [
		{ id: 11, name: 'Городской центр' },
		{ id: 12, name: 'Лист' }
	];
	const node1 = nodeByKey(initial, 1);
	let applyData: Dispatch<SetStateAction<Place[]>> = () => undefined;
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn((node: Place) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});

	function Page() {
		const [data, setData] = useState<Place[]>(initial);
		applyData = setData;

		return (
			<DropDownTree
				aria-label='Регион'
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(shell(<Page/>));
	await field().fill('город');
	await expect.poll(itemKeys).toEqual(['2']);
	await wait(150);
	expect(onLoadChildren).not.toHaveBeenCalled();
	await field().fill('ветка');
	await expect.poll(itemKeys).toEqual(['1']);
	expect(toggleOf(1)).not.toBeNull();
	expect(onLoadChildren).not.toHaveBeenCalled();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	pending.resolve();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(maybeItem(12)).not.toBeNull();
});

test('DR-15: multiple и checkChildren отмечают детей загруженного отмеченного узла без onValueChange', async () => {
	const pending = Promise.withResolvers<void>();
	const initial: Place[] = [{ id: 1, name: 'Ветка' }];
	const children = childPlaces(1);
	let applyData: Dispatch<SetStateAction<Place[]>> = () => undefined;
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn((node: Place) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});
	const onValueChange = vi.fn();

	function Page() {
		const [data, setData] = useState<Place[]>(initial);
		applyData = setData;

		return (
			<DropDownTree
				aria-label='Регион'
				multiple
				checkChildren
				defaultValue={[1]}
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onValueChange={onValueChange}
			/>
		);
	}

	await render(shell(<Page/>));
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	pending.resolve();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(item(11).getAttribute('aria-checked')).toBe('true');
	expect(item(12).getAttribute('aria-checked')).toBe('true');
	expect(item(1).getAttribute('aria-checked')).toBe('true');
	expect(checkOf(1)).not.toBeNull();
	await frames();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DR-15: multiple с четырьмя выбранными узлами и незагруженной веткой показывает «Выбрано: 4»', async () => {
	const data: Place[] = [
		{ id: 1, name: 'Раздел 1' },
		{ id: 2, name: 'Раздел 2' },
		{ id: 3, name: 'Раздел 3' },
		{ id: 4, name: 'Раздел 4' },
		{ id: 5, name: 'Ветка' }
	];
	const hasChildren = (node: Place) => node.id === 5;
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => Promise.resolve());
	const onValueChange = vi.fn();

	function Page() {
		const [places] = useState<Place[]>(data);

		return (
			<DropDownTree
				aria-label='Регион'
				multiple
				value={[1, 2, 3, 4]}
				data={places}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onValueChange={onValueChange}
			/>
		);
	}

	await render(shell(<Page/>));

	expect(summary()).toBe('Выбрано: 4');
});

test('DR-15: выбранный узел лежит в незагруженной ветке, названия нет: «Выбрано: 1», а не ключ и не пустое поле', async () => {
	await render(shell(
		<DropDownTree
			aria-label='Регион'
			multiple
			value={[77]}
			data={[{ id: 5, name: 'Ветка' }]}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={() => true}
			onLoadChildren={() => Promise.resolve()}
		/>
	));

	expect(summary()).toBe('Выбрано: 1');
});

test('DR-15: selectedItem в незагруженной ветке показывает название в поле, после загрузки узел выбран', async () => {
	const pending = Promise.withResolvers<void>();
	const initial: Place[] = [{ id: 1, name: 'Ветка' }];
	const selectedItem: Place = { id: 11, name: 'Лист из ветки' };
	const children: Place[] = [selectedItem, { id: 12, name: 'Второй лист' }];
	let applyData: Dispatch<SetStateAction<Place[]>> = () => undefined;
	const hasChildren = (node: Place) => node.id === 1;
	const onLoadChildren = vi.fn((node: Place) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});
	const onValueChange = vi.fn();

	function Page() {
		const [data, setData] = useState<Place[]>(initial);
		applyData = setData;

		return (
			<DropDownTree
				aria-label='Регион'
				value={11}
				selectedItem={selectedItem}
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onValueChange={onValueChange}
			/>
		);
	}

	await render(shell(<Page/>));
	await expect.element(field()).toHaveValue('Лист из ветки');
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	pending.resolve();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	await expect.poll(selectedKeys).toEqual(['11']);
	await expect.element(field()).toHaveValue('Лист из ветки');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DR-15: отказ пришёл во время поиска: после стирания узел свёрнут и сам не просит снова', async () => {
	const pending = Promise.withResolvers<void>();
	const data = makePlaces();
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => pending.promise);

	void pending.promise.catch(() => undefined);
	await render(shell(
		<DropDownTree
			aria-label='Регион'
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
		/>
	));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await field().fill(getText(nodeByKey(data, 1)));
	await expect.poll(() => item(1).getAttribute('aria-expanded')).toBe('false');
	pending.reject(new Error('Сбой загрузки'));
	await wait(50);
	await field().fill('');
	await wait(150);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('DR-15: multiple: все известные узлы выбраны, но ветка не загружена: «Выбрано: N», а не «Все»', async () => {
	const data = makePlaces();

	await render(shell(
		<DropDownTree
			multiple
			display='line'
			maxVisible={1}
			aria-label='Регион'
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			defaultValue={data.map(getKey)}
		/>
	));
	await expect.element(page.getByText(`Выбрано: ${String(data.length)}`)).toBeVisible();
	expect(page.getByText('Все', { exact: true }).query()).toBeNull();
});

test('DR-15: узел раскрыли при поиске, пришёл отказ: он свёрнут и там', async () => {
	const pending = Promise.withResolvers<void>();
	const data = makePlaces();

	void pending.promise.catch(() => undefined);
	await render(shell(
		<DropDownTree
			aria-label='Регион'
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={() => pending.promise}
		/>
	));
	await field().fill(getText(nodeByKey(data, 1)));
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => item(1).getAttribute('aria-busy')).toBe('true');
	pending.reject(new Error('Сбой загрузки'));
	await expect.poll(() => item(1).getAttribute('aria-expanded')).toBe('false');
});

test('DR-15: отметка клавиатуры остаётся на узле, пока грузятся его дети', async () => {
	const pending = Promise.withResolvers<void>();

	await render(shell(
		<DropDownTree
			aria-label='Регион'
			data={makePlaces()}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={() => pending.promise}
		/>
	));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => item(1).getAttribute('aria-busy')).toBe('true');
	expect(item(1).hasAttribute('data-active')).toBe(true);
});

test('DR-15: ветку с выбранным узлом свернули во время загрузки: дети пришли, она свёрнута', async () => {
	const pending = Promise.withResolvers<void>();
	const onExpandedChange = vi.fn();
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => pending.promise);
	const tree = (data: Place[]) => shell(
		<DropDownTree
			aria-label='Регион'
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
			onExpandedChange={onExpandedChange}
			value={11}
		/>
	);
	const screen = await render(tree(makePlaces()));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => item(1).getAttribute('aria-expanded')).toBe('false');
	await screen.rerender(tree(withChildren(makePlaces(), 1, [{ id: 11, name: 'Верхний' }])));
	pending.resolve();
	await wait(100);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
	expect(onExpandedChange).toHaveBeenCalledTimes(2);
});

test('DR-15: «Выбрано: N» не растёт, когда под отмеченной веткой загрузились дети', async () => {
	const data: Place[] = Array.from({ length: 5 }, (_, index) => ({ id: index + 1, name: `Область ${String(index + 1)}` }));
	const tree = (places: Place[]) => shell(
		<DropDownTree
			multiple
			checkChildren
			aria-label='Регион'
			data={places}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={() => true}
			value={[1, 2, 3, 4]}
		/>
	);
	const screen = await render(tree(data));

	await expect.element(page.getByText('Выбрано: 4')).toBeVisible();
	await screen.rerender(tree(withChildren(data, 1, [{ id: 11, name: 'Верхний' }, { id: 12, name: 'Нижний' }])));
	await wait(50);
	await expect.element(page.getByText('Выбрано: 4')).toBeVisible();
});

test('DR-15: список прокрутили от выбранного узла, выше загрузились дети: к выбранному он не прыгает', async () => {
	const pending = Promise.withResolvers<void>();
	const data: Place[] = Array.from({ length: 80 }, (_, index) => ({ id: index + 1, name: `Область ${String(index + 1)}` }));
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => pending.promise);
	const tree = (places: Place[]) => shell(
		<DropDownTree
			aria-label='Регион'
			data={places}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={() => true}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1]}
			value={60}
		/>
	);
	const screen = await render(tree(data));

	await userEvent.tab();
	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => Boolean(maybeItem(60))).toBe(true);
	const view = listBox().element();

	await expect.poll(() => view.scrollTop).toBeGreaterThan(500);
	view.scrollTop = 0;
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await screen.rerender(tree(withChildren(data, 1, [{ id: 101, name: 'Верхний' }, { id: 102, name: 'Нижний' }])));
	pending.resolve();
	await expect.poll(() => Boolean(maybeItem(101))).toBe(true);
	await wait(100);
	expect(view.scrollTop).toBe(0);
});

test('DR-15: выбранный узел на виду, выше загрузились дети: он остаётся на виду', async () => {
	const data: Place[] = Array.from({ length: 80 }, (_, index) => ({ id: index + 1, name: `Область ${String(index + 1)}` }));
	const tree = (places: Place[]) => shell(
		<DropDownTree
			aria-label='Регион'
			data={places}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={() => true}
			defaultExpandedKeys={[59]}
			value={60}
		/>
	);
	const screen = await render(tree(data));

	await userEvent.tab();
	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => Boolean(maybeItem(60))).toBe(true);
	await wait(100);
	const children = Array.from({ length: 30 }, (_, index) => ({ id: 1000 + index, name: `Район ${String(index + 1)}` }));

	await screen.rerender(tree(withChildren(data, 59, children)));
	await expect.poll(() => {
		const view = listBox().element().getBoundingClientRect();
		const row = maybeItem(60)?.getBoundingClientRect();

		return row !== undefined && row.top >= view.top - 1 && row.bottom <= view.bottom + 1;
	}).toBe(true);
});

test('DR-15: пустой ответ пришёл во время поиска: после стирания узел раскрыт и второй раз не просит', async () => {
	const pending = Promise.withResolvers<void>();
	const data = makePlaces();
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => pending.promise);

	await render(shell(
		<DropDownTree
			aria-label='Регион'
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
		/>
	));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await field().fill(getText(nodeByKey(data, 1)));
	await expect.poll(() => item(1).getAttribute('aria-expanded')).toBe('false');
	pending.resolve();
	await wait(50);
	await field().fill('');
	await wait(150);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

const revealTree = (data: Place[], value: number | null) => shell(
	<DropDownTree
		aria-label='Регион'
		data={data}
		getKey={getKey}
		getChildren={getChildren}
		getText={getText}
		hasChildren={(node) => node.id === 1}
		value={value}
	/>
);
const upper: Place = { id: 11, name: 'Верхний' };

test('DR-3: дети выбранной ветки загрузились при закрытом списке: при новом открытии предки раскрыты', async () => {
	const screen = await render(revealTree(makePlaces(), 11));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.keyboard('{Escape}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await screen.rerender(revealTree(withChildren(makePlaces(), 1, [upper]), 11));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
});

test('DR-3: страница сменила значение вместе с загрузкой ветки: предки раскрыты', async () => {
	const screen = await render(revealTree(makePlaces(), null));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await screen.rerender(revealTree(withChildren(makePlaces(), 1, [upper]), 11));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
});

test('DR-3: выбранный узел появился в загруженной ветке: предки раскрыты', async () => {
	const other: Place = { id: 12, name: 'Нижний' };
	const screen = await render(revealTree(withChildren(makePlaces(), 1, [other]), 11));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	expect(maybeItem(12)).toBeNull();
	await screen.rerender(revealTree(withChildren(makePlaces(), 1, [upper, other]), 11));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
});

test('DR-15: значение сменили на узел незагруженной ветки, потом она загрузилась: ветка свёрнута', async () => {
	const screen = await render(revealTree(makePlaces(), null));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await screen.rerender(revealTree(makePlaces(), 11));
	await wait(50);
	await screen.rerender(revealTree(withChildren(makePlaces(), 1, [upper]), 11));
	await wait(100);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
});

test('DR-15: дерево перечитали при открытом списке, пришёл прежний ответ: ветка просит детей снова', async () => {
	const first = Promise.withResolvers<void>();
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => first.promise);
	const tree = (loading: boolean) => shell(
		<DropDownTree
			aria-label='Регион'
			data={makePlaces()}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
			loading={loading}
		/>
	);
	const screen = await render(tree(false));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await screen.rerender(tree(true));
	await screen.rerender(tree(false));
	await wait(50);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
	first.resolve();
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});

test('DR-15: прежний ответ пришёл, пока дерево перечитывают: ветка просит детей только после', async () => {
	const first = Promise.withResolvers<void>();
	const onLoadChildren = vi.fn<(node: Place) => Promise<unknown>>(() => first.promise);
	const tree = (loading: boolean) => shell(
		<DropDownTree
			aria-label='Регион'
			data={makePlaces()}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
			loading={loading}
		/>
	);
	const screen = await render(tree(false));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await screen.rerender(tree(true));
	first.resolve();
	await wait(50);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
	await screen.rerender(tree(false));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});
