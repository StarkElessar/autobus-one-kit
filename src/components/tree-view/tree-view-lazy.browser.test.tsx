import '#styles/tokens.css';

import { act, type Dispatch, Profiler, type SetStateAction, StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { type TreeCheckedDetails, TreeExpandButtons, type TreeKey, TreeView } from '.';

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

interface Node {
	id: number;
	text: string;
	items?: Node[];
}

const getKey = (node: Node) => node.id;
const getChildren = (node: Node) => node.items;
const getText = (node: Node) => node.text;

const makeLazyTree = (): Node[] => [
	{ id: 1, text: 'Ветка' },
	{ id: 2, text: 'Сосед' },
	{ id: 3, text: 'Ещё ветка' }
];

const childNodes = (parentId: number): Node[] => [
	{ id: parentId * 10 + 1, text: 'Первый' },
	{ id: parentId * 10 + 2, text: 'Второй' }
];

const findNodeOrNull = (data: readonly Node[], key: number): Node | null => {
	for (const node of data) {
		if (getKey(node) === key) {
			return node;
		}

		if (node.items) {
			const found = findNodeOrNull(node.items, key);

			if (found) {
				return found;
			}
		}
	}

	return null;
};

const nodeByKey = (data: readonly Node[], key: number) => {
	const node = findNodeOrNull(data, key);

	if (!node) {
		throw new Error(`Узел ${String(key)} не найден`);
	}

	return node;
};

const withChildren = (data: readonly Node[], key: number, children: Node[]): Node[] => data.map((node) => {
	if (node.id === key) {
		return { ...node, items: children };
	}

	if (!node.items) {
		return node;
	}

	return { ...node, items: withChildren(node.items, key, children) };
});

const withoutChildren = (data: readonly Node[], key: number): Node[] => data.map((node) => {
	if (node.id === key) {
		return { id: node.id, text: node.text };
	}

	if (!node.items) {
		return node;
	}

	return { ...node, items: withoutChildren(node.items, key) };
});

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const wait = (ms: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, ms);
});

const scroller = (container: ParentNode = document) => {
	const element = container.querySelector<HTMLElement>('[data-tree-scroller]');

	if (!element) {
		throw new Error('Область прокрутки дерева не найдена');
	}

	return element;
};

const maybeItemByKey = (key: number, container: ParentNode = document) =>
	container.querySelector<HTMLElement>(`[data-tree-item][data-key="${String(key)}"]`);

const itemByKey = (key: number, container: ParentNode = document) => {
	const element = maybeItemByKey(key, container);

	if (!element) {
		throw new Error(`Узел ${String(key)} не найден`);
	}

	return element;
};

const textOf = (key: number) => {
	const element = itemByKey(key).querySelector<HTMLElement>('[data-tree-text]');

	if (!element) {
		throw new Error(`Текст узла ${String(key)} не найден`);
	}

	return element;
};

const textLeft = (key: number) => textOf(key).getBoundingClientRect().left;

const toggleOf = (key: number) => {
	const element = itemByKey(key).querySelector<HTMLElement>('[data-tree-toggle]');

	if (!element) {
		throw new Error(`Стрелка узла ${String(key)} не найдена`);
	}

	return element;
};

const loaderOf = (key: number) => {
	const loader = toggleOf(key).querySelector<HTMLElement>('[data-tree-loader]');

	if (!loader) {
		throw new Error(`Индикатор узла ${String(key)} не найден`);
	}

	return loader;
};

const checkboxOf = (key: number) => {
	const input = itemByKey(key).querySelector<HTMLInputElement>('input[data-tree-checkbox]');

	if (!input) {
		throw new Error(`Флажок узла ${String(key)} не найден`);
	}

	return input;
};

const selectedKeys = (container: ParentNode = document) =>
	[...container.querySelectorAll<HTMLElement>('[data-tree-item]')]
		.filter((element) => element.hasAttribute('data-selected') || element.getAttribute('aria-selected') === 'true')
		.map((element) => element.getAttribute('data-key'));

const normalizeKeys = (keys: readonly TreeKey[] | undefined) =>
	[...(keys ?? [])].map((key) => Number(key)).sort((left, right) => left - right);

const expandButton = (action: string) => {
	const button = document.querySelector<HTMLButtonElement>(`[data-tree-expand="${action}"]`);

	if (!button) {
		throw new Error(`Кнопка ${action} не найдена`);
	}

	return button;
};

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('TV-20: стрелка есть у узла с hasChildren «да» без детей, а у узла с «нет» её нет', async () => {
	const data: Node[] = [
		{ id: 1, text: 'Ветка' },
		{ id: 2, text: 'Лист' }
	];
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => Promise.resolve());
	const hasChildren = (node: Node) => node.id === 1;

	await render(
		<StrictMode>
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		</StrictMode>
	);

	expect(itemByKey(1).querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(itemByKey(2).querySelector('[data-tree-toggle]')).toBeNull();
	expect(onLoadChildren).not.toHaveBeenCalled();
});

test('TV-20: клик по стрелке один раз просит детей с самим узлом, дети появились, узел раскрыт', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const node1 = nodeByKey(initial, 1);
	const children = childNodes(1);
	let applyData: Dispatch<SetStateAction<Node[]>> = () => undefined;
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn((node: Node) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});

	function Page() {
		const [data, setData] = useState<Node[]>(initial);
		applyData = setData;

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	pending.resolve();
	await expect.poll(() => maybeItemByKey(11) !== null).toBe(true);
	expect(maybeItemByKey(12)).not.toBeNull();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
	await expect.poll(() => toggleOf(1).querySelector('svg')).not.toBeNull();
	await frames();
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test.each(['defaultExpandedKeys', 'expandedKeys', 'клавиша вправо'] as const)(
	'TV-20: узел, раскрытый через %s, просит детей один раз',
	async (way) => {
		const pending = Promise.withResolvers<void>();
		const initial = makeLazyTree();
		const node1 = nodeByKey(initial, 1);
		const hasChildren = (node: Node) => node.id === 1;
		const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
		const ignoreExpandedChange = () => undefined;

		function Page() {
			const [data] = useState<Node[]>(initial);
			const props = {
				data,
				getKey,
				getChildren,
				getText,
				hasChildren,
				onLoadChildren
			};

			if (way === 'defaultExpandedKeys') {
				return <TreeView {...props} defaultExpandedKeys={[1]}/>;
			}

			if (way === 'expandedKeys') {
				return (
					<TreeView
						{...props}
						expandedKeys={[1]}
						onExpandedChange={ignoreExpandedChange}
					/>
				);
			}

			return <TreeView {...props}/>;
		}

		await render(
			<StrictMode>
				<Page/>
			</StrictMode>
		);

		if (way === 'клавиша вправо') {
			itemByKey(1).focus();
			await userEvent.keyboard('{ArrowRight}');
		}

		await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
		expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
		await frames();
		expect(onLoadChildren).toHaveBeenCalledTimes(1);
		expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
	}
);

test('TV-20: из 1000 раскрытых незагруженных корней сразу просит меньше 60, после прокрутки доходит до последнего', async () => {
	const pending = Promise.withResolvers<void>();
	const data: Node[] = Array.from({ length: 1000 }, (_, index) => ({
		id: index + 1,
		text: `Раздел ${String(index + 1)}`
	}));
	const keys = data.map(getKey);
	const hasChildren = () => true;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);

	function Page() {
		const [treeData] = useState<Node[]>(data);

		return (
			<TreeView
				data={treeData}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				defaultExpandedKeys={keys}
				height={300}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);

	await expect.poll(() => onLoadChildren.mock.calls.length).toBeGreaterThan(0);
	expect(onLoadChildren.mock.calls.length).toBeLessThan(60);
	await expect.poll(() => {
		const area = scroller();

		area.scrollTop = area.scrollHeight;

		return onLoadChildren.mock.calls.some(([node]) => node.id === 1000);
	}, { timeout: 3000 }).toBe(true);
});

interface LoadingPageProps {
	loading: boolean;
}

test('TV-20: при loading дерево не просит детей, после снятия loading просит один раз', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const node1 = nodeByKey(initial, 1);
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);

	function Page({
		loading
	}: LoadingPageProps) {
		const [data] = useState<Node[]>(initial);

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				defaultExpandedKeys={[1]}
				loading={loading}
			/>
		);
	}

	const screen = await render(
		<StrictMode>
			<Page loading/>
		</StrictMode>
	);

	await wait(150);
	expect(onLoadChildren).not.toHaveBeenCalled();
	await screen.rerender(
		<StrictMode>
			<Page loading={false}/>
		</StrictMode>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	await frames();
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('TV-20: новые data без детей при раскрытом узле снова просят детей', async () => {
	const resolvers: Array<() => void> = [];
	const initial: Node[] = [
		{ id: 1, text: 'Ветка' },
		{ id: 2, text: 'Сосед' }
	];
	const node1 = nodeByKey(initial, 1);
	const children = childNodes(1);
	let applyData: Dispatch<SetStateAction<Node[]>> = () => undefined;
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn((node: Node) => {
		const pending = Promise.withResolvers<void>();

		resolvers.push(() => {
			pending.resolve();
		});
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});

	function Page() {
		const [data, setData] = useState<Node[]>(initial);
		applyData = setData;

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				defaultExpandedKeys={[1]}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	resolvers[0]?.();
	await expect.poll(() => maybeItemByKey(11) !== null).toBe(true);
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]') === null).toBe(true);
	act(() => {
		applyData((data) => withoutChildren(data, 1));
	});
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	expect(onLoadChildren.mock.calls[1]?.[0]?.id).toBe(1);
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
});

test('TV-20: TreeExpandButtons с hasChildren открывает уровень незагруженных корней и отдаёт их ключи', async () => {
	const data: Node[] = [
		{ id: 1, text: 'Раздел 1' },
		{ id: 2, text: 'Раздел 2' }
	];
	const hasChildren = () => true;
	const onExpandedChange = vi.fn<(keys: readonly TreeKey[]) => void>();

	await render(
		<StrictMode>
			<TreeExpandButtons
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				hasChildren={hasChildren}
				expandedKeys={[]}
				onExpandedChange={onExpandedChange}
			/>
		</StrictMode>
	);

	const button = expandButton('expand-level');

	expect(button.disabled).toBe(false);
	expect(button.getAttribute('aria-disabled')).not.toBe('true');
	await userEvent.click(button);
	await frames();
	expect(normalizeKeys(onExpandedChange.mock.lastCall?.[0])).toEqual([1, 2]);
});

test('TV-20: без onLoadChildren и hasChildren узел с пустыми items остаётся без стрелки', async () => {
	const data: Node[] = [
		{ id: 1, text: 'Пустой', items: [] },
		{ id: 2, text: 'Лист' }
	];

	await render(
		<StrictMode>
			<TreeView data={data} getKey={getKey} getChildren={getChildren} getText={getText}/>
		</StrictMode>
	);

	expect(itemByKey(1).querySelector('[data-tree-toggle]')).toBeNull();
	expect(itemByKey(2).querySelector('[data-tree-toggle]')).toBeNull();
});

test('TV-20: стрелка вправо у раскрытого загружающегося узла не переводит выбор на соседа', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<StrictMode>
			<TreeView
				data={initial}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				selectable
				defaultExpandedKeys={[1]}
				defaultSelectedKey={1}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onSelectedKeyChange={onSelectedKeyChange}
			/>
		</StrictMode>
	);

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	itemByKey(1).focus();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	expect(selectedKeys()).toEqual(['1']);
	expect(document.activeElement?.getAttribute('data-key')).toBe('1');
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-21: во время загрузки виден индикатор, строка занята, текст не сдвигается, после загрузки индикатора нет', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const children = childNodes(1);
	let applyData: Dispatch<SetStateAction<Node[]>> = () => undefined;
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn((node: Node) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});

	function Page() {
		const [data, setData] = useState<Node[]>(initial);
		applyData = setData;

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	const beforeLeft = textLeft(1);
	const toggleBefore = toggleOf(1);

	await userEvent.click(toggleBefore);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(toggleOf(1)).toBe(toggleBefore);
	expect(loaderOf(1).getBoundingClientRect().width).toBeGreaterThan(0);
	expect(itemByKey(1).getAttribute('aria-busy')).toBe('true');
	expect(Math.abs(textLeft(1) - beforeLeft)).toBeLessThanOrEqual(1);
	pending.resolve();
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]') === null).toBe(true);
	expect(itemByKey(1).getAttribute('aria-busy')).not.toBe('true');
	expect(toggleOf(1).querySelector('svg')).not.toBeNull();
	expect(maybeItemByKey(11)).not.toBeNull();
});

test('TV-21: клик по индикатору сворачивает узел, ответ не раскрывает его, повторное раскрытие не просит снова', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const children = childNodes(1);
	let applyData: Dispatch<SetStateAction<Node[]>> = () => undefined;
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn((node: Node) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});

	function Page() {
		const [data, setData] = useState<Node[]>(initial);
		applyData = setData;

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await userEvent.click(loaderOf(1));
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	await userEvent.click(toggleOf(1));
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('true');
	await wait(150);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	pending.resolve();
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]') === null).toBe(true);
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	expect(maybeItemByKey(11)).toBeNull();
});

test('TV-21: пока один узел грузится, другой можно выбрать и раскрыть', async () => {
	const pending = Promise.withResolvers<void>();
	const initial: Node[] = [
		{ id: 1, text: 'Ветка' },
		{ id: 2, text: 'Раздел', items: [{ id: 21, text: 'Ребёнок' }] },
		{ id: 3, text: 'Лист' }
	];
	const node2 = nodeByKey(initial, 2);
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	function Page() {
		const [data] = useState<Node[]>(initial);

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				selectable
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onSelectedKeyChange={onSelectedKeyChange}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(loaderOf(1)).not.toBeNull();
	await userEvent.click(textOf(2));
	await expect.poll(() => selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, node2);
	await userEvent.click(toggleOf(2));
	await expect.poll(() => maybeItemByKey(21) !== null).toBe(true);
	expect(itemByKey(1).getAttribute('aria-busy')).toBe('true');
	expect(loaderOf(1)).not.toBeNull();
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('TV-22: отказ сворачивает узел, убирает индикатор, следующее раскрытие просит снова', async () => {
	const first = Promise.withResolvers<void>();
	const second = Promise.withResolvers<void>();
	let requests = 0;
	const initial = makeLazyTree();
	const node1 = nodeByKey(initial, 1);
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => {
		requests += 1;

		return requests === 1 ? first.promise : second.promise;
	});

	void first.promise.catch(() => undefined);

	function Page() {
		const [data] = useState<Node[]>(initial);

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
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
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	expect(toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	expect(itemByKey(1).getAttribute('aria-busy')).not.toBe('true');
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	expect(onLoadChildren.mock.calls[1]?.[0]).toBe(node1);
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
});

test('TV-22: синхронная ошибка onLoadChildren сворачивает узел и следующее раскрытие просит снова', async () => {
	const second = Promise.withResolvers<void>();
	let requests = 0;
	const initial = makeLazyTree();
	const node1 = nodeByKey(initial, 1);
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => {
		requests += 1;

		if (requests === 1) {
			throw new Error('Сбой загрузки');
		}

		return second.promise;
	});

	function Page() {
		const [data] = useState<Node[]>(initial);

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	expect(toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	expect(onLoadChildren.mock.calls[1]?.[0]).toBe(node1);
});

test('TV-22: отказ после сворачивания не зовёт onExpandedChange лишний раз', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const onExpandedChange = vi.fn<(keys: readonly TreeKey[]) => void>();

	void pending.promise.catch(() => undefined);

	function Page() {
		const [expanded, setExpanded] = useState<readonly TreeKey[]>([]);
		const handleExpandedChange = (keys: readonly TreeKey[]) => {
			onExpandedChange(keys);
			setExpanded(keys);
		};

		return (
			<TreeView
				data={initial}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				expandedKeys={expanded}
				onExpandedChange={handleExpandedChange}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onExpandedChange.mock.calls.length).toBe(2);
	expect(normalizeKeys(onExpandedChange.mock.lastCall?.[0])).toEqual([]);
	pending.reject(new Error('Ошибка загрузки'));
	await wait(150);
	expect(onExpandedChange).toHaveBeenCalledTimes(2);
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('false');
});

test('TV-22: если страница не ответила на сворачивание после отказа, повторного запроса нет', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const node1 = nodeByKey(initial, 1);
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const onExpandedChange = vi.fn<(keys: readonly TreeKey[]) => void>();

	void pending.promise.catch(() => undefined);

	function Page() {
		const [data] = useState<Node[]>(initial);

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				expandedKeys={[1]}
				onExpandedChange={onExpandedChange}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	expect(onLoadChildren.mock.calls[0]?.[0]).toBe(node1);
	pending.reject(new Error('Ошибка загрузки'));
	await expect.poll(() => onExpandedChange.mock.calls.length).toBeGreaterThan(0);
	expect(normalizeKeys(onExpandedChange.mock.lastCall?.[0])).toEqual([]);
	await wait(300);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('TV-22: ответ без детей оставляет узел раскрытым и пустым, повторно просит только после сворачивания и раскрытия', async () => {
	const first = Promise.withResolvers<void>();
	const second = Promise.withResolvers<void>();
	let requests = 0;
	const initial = makeLazyTree();
	const node1 = nodeByKey(initial, 1);
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => {
		requests += 1;

		return requests === 1 ? first.promise : second.promise;
	});

	function Page() {
		const [data] = useState<Node[]>(initial);

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	first.resolve();
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]') === null).toBe(true);
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
	expect(maybeItemByKey(11)).toBeNull();
	expect(itemByKey(1).getAttribute('aria-busy')).not.toBe('true');
	await wait(150);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	expect(onLoadChildren.mock.calls[1]?.[0]).toBe(node1);
});

test('TV-22: если дерево убрали до отказа, onExpandedChange не зовётся', async () => {
	const pending = Promise.withResolvers<void>();
	const initial = makeLazyTree();
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const onExpandedChange = vi.fn<(keys: readonly TreeKey[]) => void>();

	void pending.promise.catch(() => undefined);

	function Page() {
		const [data] = useState<Node[]>(initial);

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				expandedKeys={[1]}
				onExpandedChange={onExpandedChange}
			/>
		);
	}

	const screen = await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await screen.unmount();
	pending.reject(new Error('Ошибка загрузки'));
	await wait(150);
	expect(onExpandedChange).not.toHaveBeenCalled();
});

test('TV-23: дети, загруженные под отмеченным узлом, отмечены без onCheckedChange, снятие ребёнка убирает родителя', async () => {
	const pending = Promise.withResolvers<void>();
	const initial: Node[] = [
		{ id: 1, text: 'Ветка' },
		{ id: 2, text: 'Сосед' }
	];
	const children: Node[] = [
		{ id: 11, text: 'Первый' },
		{ id: 12, text: 'Второй' },
		{ id: 13, text: 'Третий' }
	];
	let applyData: Dispatch<SetStateAction<Node[]>> = () => undefined;
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn((node: Node) => {
		applyData((data) => withChildren(data, node.id, children));

		return pending.promise;
	});
	const onCheckedChange = vi.fn<(keys: readonly TreeKey[], details: TreeCheckedDetails) => void>();

	function Page() {
		const [data, setData] = useState<Node[]>(initial);
		applyData = setData;

		return (
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				checkboxes
				checkChildren
				defaultCheckedKeys={[1]}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onCheckedChange={onCheckedChange}
			/>
		);
	}

	await render(
		<StrictMode>
			<Page/>
		</StrictMode>
	);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	pending.resolve();
	await expect.poll(() => maybeItemByKey(11) !== null).toBe(true);
	expect(checkboxOf(11).checked).toBe(true);
	expect(checkboxOf(12).checked).toBe(true);
	expect(checkboxOf(13).checked).toBe(true);
	expect(checkboxOf(1).checked).toBe(true);
	expect(onCheckedChange).not.toHaveBeenCalled();
	await userEvent.click(checkboxOf(11));
	await expect.poll(() => onCheckedChange.mock.calls.length).toBe(1);
	const call = onCheckedChange.mock.lastCall;

	expect(normalizeKeys(call?.[0])).toEqual([12, 13]);
	expect(call?.[0]).not.toContain(1);
	expect(normalizeKeys(call?.[1].indeterminateKeys)).toEqual([1]);
	expect(checkboxOf(11).checked).toBe(false);
	expect(checkboxOf(12).checked).toBe(true);
	expect(checkboxOf(13).checked).toBe(true);
	expect(checkboxOf(1).indeterminate).toBe(true);
});

test.each(['selectedKey', 'defaultSelectedKey'] as const)(
	'TV-24: %s в незагруженной ветке не сбрасывается и выбирает узел после загрузки',
	async (way) => {
		const pending = Promise.withResolvers<void>();
		const initial: Node[] = [
			{ id: 1, text: 'Ветка' },
			{ id: 2, text: 'Сосед' }
		];
		const children = childNodes(1);
		let applyData: Dispatch<SetStateAction<Node[]>> = () => undefined;
		const hasChildren = (node: Node) => node.id === 1;
		const onLoadChildren = vi.fn((node: Node) => {
			applyData((data) => withChildren(data, node.id, children));

			return pending.promise;
		});
		const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

		function Page() {
			const [data, setData] = useState<Node[]>(initial);
			applyData = setData;
			const selectionProps = way === 'selectedKey' ? { selectedKey: 11 } : { defaultSelectedKey: 11 };

			return (
				<TreeView
					data={data}
					getKey={getKey}
					getChildren={getChildren}
					getText={getText}
					selectable
					{...selectionProps}
					hasChildren={hasChildren}
					onLoadChildren={onLoadChildren}
					onSelectedKeyChange={onSelectedKeyChange}
				/>
			);
		}

		await render(
			<StrictMode>
				<Page/>
			</StrictMode>
		);
		await frames();
		await wait(150);
		expect(onSelectedKeyChange).not.toHaveBeenCalled();
		await userEvent.click(toggleOf(1));
		await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
		pending.resolve();
		await expect.poll(() => maybeItemByKey(11) !== null).toBe(true);
		await expect.poll(() => selectedKeys()).toEqual(['11']);
		await frames();
		expect(onSelectedKeyChange).not.toHaveBeenCalled();
	}
);

test('TV-24: без незагруженных веток пропавший выбранный узел снимает выбор как в TV-6', async () => {
	const initial: Node[] = [
		{ id: 1, text: 'Раздел', items: [{ id: 11, text: 'Лист' }] },
		{ id: 2, text: 'Фото' }
	];
	const withoutPhoto: Node[] = [{ id: 1, text: 'Раздел', items: [{ id: 11, text: 'Лист' }] }];
	const hasChildren = (node: Node) => node.id === 1;
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => Promise.resolve());
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();
	const view = (data: readonly Node[]) => (
		<StrictMode>
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				selectable
				defaultSelectedKey={2}
				hasChildren={hasChildren}
				onLoadChildren={onLoadChildren}
				onSelectedKeyChange={onSelectedKeyChange}
			/>
		</StrictMode>
	);
	const screen = await render(view(initial));

	expect(selectedKeys()).toEqual(['2']);
	await screen.rerender(view(withoutPhoto));
	await expect.poll(() => onSelectedKeyChange.mock.calls.length).toBe(1);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(null, null);
	expect(selectedKeys()).toEqual([]);
	expect(onLoadChildren).not.toHaveBeenCalled();
});

test.each(['сразу', 'через Promise'] as const)('TV-22: отказ %s у двух веток сворачивает обе', async (way) => {
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => {
		if (way === 'сразу') {
			throw new Error('Сбой загрузки');
		}

		return Promise.reject(new Error('Сбой загрузки'));
	});

	await render(
		<TreeView
			data={makeLazyTree()}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id !== 2}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1, 3]}
		/>
	);
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	await expect.poll(() => itemByKey(3).getAttribute('aria-expanded')).toBe('false');
	expect(onLoadChildren).toHaveBeenCalledTimes(2);
});

test('TV-22: отказ пришёл, пока родитель свёрнут: ветка свёрнута, раскрытие просит снова', async () => {
	const pending = Promise.withResolvers<void>();
	const data: Node[] = [{ id: 1, text: 'Родитель', items: [{ id: 11, text: 'Ветка' }] }];
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);

	void pending.promise.catch(() => undefined);
	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 11}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1, 11]}
		/>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => maybeItemByKey(11)).toBeNull();
	pending.reject(new Error('Сбой загрузки'));
	await wait(50);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => maybeItemByKey(11)?.getAttribute('aria-expanded')).toBe('false');
	await userEvent.click(toggleOf(11));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});

const nested = (): Node[] => [{ id: 1, text: 'Родитель', items: [{ id: 11, text: 'Ветка' }] }];

test('TV-22: пустой ответ, родителя свернули и раскрыли: ветка просит детей снова', async () => {
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => Promise.resolve());

	await render(
		<TreeView
			data={nested()}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 11}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1, 11]}
		/>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await expect.poll(() => toggleOf(11).querySelector('[data-tree-loader]')).toBeNull();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => maybeItemByKey(11)).toBeNull();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => maybeItemByKey(11)?.getAttribute('aria-expanded')).toBe('true');
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	await wait(100);
	expect(onLoadChildren).toHaveBeenCalledTimes(2);
});

test('TV-22: дети уже в data, а Promise отклонён: узел остаётся раскрытым', async () => {
	const pending = Promise.withResolvers<void>();
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const tree = (data: Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1]}
		/>
	);

	void pending.promise.catch(() => undefined);
	const screen = await render(tree(makeLazyTree()));

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await screen.rerender(tree(withChildren(makeLazyTree(), 1, childNodes(1))));
	pending.reject(new Error('Сбой загрузки'));
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
	expect(maybeItemByKey(11)).not.toBeNull();
});

test('TV-22: отказ сворачивает узел и в дереве, которое успели выключить', async () => {
	const pending = Promise.withResolvers<void>();
	const data = makeLazyTree();
	const tree = (disabled: boolean) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={() => pending.promise}
			defaultExpandedKeys={[1]}
			disabled={disabled}
		/>
	);

	void pending.promise.catch(() => undefined);
	const screen = await render(tree(false));

	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]')).not.toBeNull();
	await screen.rerender(tree(true));
	pending.reject(new Error('Сбой загрузки'));
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
});

test('TV-21: у свёрнутого во время загрузки узла обычная стрелка, строка не занята', async () => {
	const pending = Promise.withResolvers<void>();

	await render(
		<TreeView
			data={makeLazyTree()}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={() => pending.promise}
			defaultExpandedKeys={[1]}
		/>
	);
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]')).not.toBeNull();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	expect(toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	expect(toggleOf(1).querySelector('svg')).not.toBeNull();
	expect(itemByKey(1).hasAttribute('aria-busy')).toBe(false);
});

test('TV-20: после перечитывания дерева раскрытая пустая ветка просит детей снова', async () => {
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => Promise.resolve());
	const tree = (data: Node[], loading: boolean) => (
		<StrictMode>
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={(node) => node.id === 1}
				onLoadChildren={onLoadChildren}
				defaultExpandedKeys={[1]}
				loading={loading}
			/>
		</StrictMode>
	);
	const screen = await render(tree(makeLazyTree(), false));

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	await screen.rerender(tree(makeLazyTree(), true));
	await screen.rerender(tree(makeLazyTree(), false));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});

test.each(['ответ', 'отказ'] as const)(
	'TV-20: %s на запрос до перечитывания ветку не трогает, она просит детей заново',
	async (way) => {
		const first = Promise.withResolvers<void>();
		const second = Promise.withResolvers<void>();
		const answers = [first.promise, second.promise];
		const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => answers.shift() ?? Promise.resolve());
		const onExpandedChange = vi.fn();
		const fresh = makeLazyTree();
		const tree = (data: Node[], loading: boolean) => (
			<StrictMode>
				<TreeView
					data={data}
					getKey={getKey}
					getChildren={getChildren}
					getText={getText}
					hasChildren={(node) => node.id === 1}
					onLoadChildren={onLoadChildren}
					defaultExpandedKeys={[1]}
					onExpandedChange={onExpandedChange}
					loading={loading}
				/>
			</StrictMode>
		);

		void first.promise.catch(() => undefined);
		const screen = await render(tree(makeLazyTree(), false));

		await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
		await screen.rerender(tree(makeLazyTree(), true));
		await screen.rerender(tree(fresh, false));
		await wait(100);
		expect(onLoadChildren).toHaveBeenCalledTimes(1);

		if (way === 'ответ') {
			first.resolve();
		}
		else {
			first.reject(new Error('Сбой загрузки'));
		}

		await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
		expect(onLoadChildren.mock.calls[1]?.[0]).toBe(fresh[0]);
		expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
		expect(onExpandedChange).not.toHaveBeenCalled();
		await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]')).not.toBeNull();
	}
);

test('TV-21: ответы, пришедшие разом, перерисовывают дерево вместе', async () => {
	const pending = Promise.withResolvers<void>();
	const data: Node[] = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, text: `Раздел ${String(index + 1)}` }));
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const onRender = vi.fn();

	await render(
		<Profiler id='tree' onRender={onRender}>
			<TreeView
				data={data}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				hasChildren={() => true}
				onLoadChildren={onLoadChildren}
				defaultExpandedKeys={data.map(getKey)}
			/>
		</Profiler>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(12);
	await frames();
	onRender.mockClear();
	pending.resolve();
	await expect.poll(() => document.querySelector('[data-tree-loader]')).toBeNull();
	await frames();
	expect(onRender.mock.calls.length).toBeLessThan(5);
});

test('TV-22: пустой ответ, строку прокрутили из вида и обратно: второй раз не просит', async () => {
	const data: Node[] = Array.from({ length: 300 }, (_, index) => ({ id: index + 1, text: `Раздел ${String(index + 1)}` }));
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => Promise.resolve());

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 5}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[5]}
			height={200}
		/>
	);
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	scroller().scrollTop = 4000;
	await expect.poll(() => maybeItemByKey(5)).toBeNull();
	scroller().scrollTop = 0;
	await expect.poll(() => maybeItemByKey(5)).not.toBeNull();
	await wait(100);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
});

test('TV-20: дети загрузились под свёрнутым родителем и пропали в новых data: раскрытая ветка просит снова', async () => {
	const pending = Promise.withResolvers<void>();
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const tree = (data: Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 11}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1, 11]}
		/>
	);
	const screen = await render(tree(nested()));

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => maybeItemByKey(11)).toBeNull();
	await screen.rerender(tree(withChildren(nested(), 11, childNodes(11))));
	pending.resolve();
	await wait(50);
	await screen.rerender(tree(nested()));
	await userEvent.click(toggleOf(1));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});

test('TV-20: ответ на прежний запрос пришёл во время перечитывания: просит один раз и только после него', async () => {
	const pending = Promise.withResolvers<void>();
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const tree = (loading: boolean) => (
		<TreeView
			data={makeLazyTree()}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1]}
			loading={loading}
		/>
	);
	const screen = await render(tree(false));

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await screen.rerender(tree(true));
	pending.resolve();
	await wait(50);
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
	await screen.rerender(tree(false));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
	await wait(50);
	expect(onLoadChildren).toHaveBeenCalledTimes(2);
});

test('TV-20: дети пришли в data позже ответа, потом пропали: раскрытая ветка просит снова', async () => {
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => Promise.resolve());
	const tree = (data: Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 1}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[1]}
		/>
	);
	const screen = await render(tree(makeLazyTree()));

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	await expect.poll(() => toggleOf(1).querySelector('[data-tree-loader]')).toBeNull();
	await screen.rerender(tree(withChildren(makeLazyTree(), 1, childNodes(1))));
	await expect.poll(() => maybeItemByKey(11)).not.toBeNull();
	await screen.rerender(tree(makeLazyTree()));
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});

test('TV-20: ответ на прежний запрос пришёл, а строка прокручена из вида: просит, только когда её видно', async () => {
	const pending = Promise.withResolvers<void>();
	const data: Node[] = Array.from({ length: 300 }, (_, index) => ({ id: index + 1, text: `Раздел ${String(index + 1)}` }));
	const onLoadChildren = vi.fn<(node: Node) => Promise<unknown>>(() => pending.promise);
	const tree = (loading: boolean) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			hasChildren={(node) => node.id === 5}
			onLoadChildren={onLoadChildren}
			defaultExpandedKeys={[5]}
			loading={loading}
			height={200}
		/>
	);
	const screen = await render(tree(false));

	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(1);
	scroller().scrollTop = 4000;
	await expect.poll(() => maybeItemByKey(5)).toBeNull();
	await screen.rerender(tree(true));
	await screen.rerender(tree(false));
	pending.resolve();
	await wait(100);
	expect(maybeItemByKey(5)).toBeNull();
	expect(onLoadChildren).toHaveBeenCalledTimes(1);
	scroller().scrollTop = 0;
	await expect.poll(() => onLoadChildren.mock.calls.length).toBe(2);
});
