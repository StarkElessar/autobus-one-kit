import '#styles/tokens.css';

import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import {
	type TreeCheckedDetails,
	type TreeDropEvent,
	type TreeDropPosition,
	type TreeItemState,
	type TreeKey,
	TreeView
} from '.';

interface Node {
	id: number;
	text: string;
	items?: Node[];
}

const getKey = (node: Node) => node.id;
const getChildren = (node: Node) => node.items;
const getText = (node: Node) => node.text;

const makeTree = (): Node[] => [
	{
		id: 1,
		text: 'Документы',
		items: [
			{
				id: 11,
				text: 'Договоры',
				items: [
					{ id: 111, text: 'Аренда' },
					{ id: 112, text: 'Поставка' }
				]
			},
			{ id: 12, text: 'Счета' }
		]
	},
	{ id: 2, text: 'Фото' },
	{ id: 3, text: 'Отчёты', items: [{ id: 31, text: 'Год' }] }
];

const makeMovedTree = (): Node[] => [
	{
		id: 1,
		text: 'Документы',
		items: [
			{
				id: 11,
				text: 'Договоры',
				items: [
					{ id: 111, text: 'Аренда' },
					{ id: 112, text: 'Поставка' }
				]
			},
			{ id: 12, text: 'Счета' }
		]
	},
	{
		id: 3,
		text: 'Отчёты',
		items: [
			{ id: 31, text: 'Год' },
			{ id: 2, text: 'Фото' }
		]
	}
];

const makeBigTree = (): Node[] => Array.from({ length: 100 }, (_, rootIndex) => ({
	id: rootIndex + 1,
	text: `Раздел ${String(rootIndex + 1)}`,
	items: Array.from({ length: 100 }, (_, childIndex) => ({
		id: (rootIndex + 1) * 1000 + childIndex,
		text: `Лист ${String(rootIndex + 1)}.${String(childIndex + 1)}`
	}))
}));

const tree = makeTree();
const bigTree = makeBigTree();
const bigRootKeys = bigTree.map(getKey);
const lastLeafId = 100 * 1000 + 99;

const findNode = (data: readonly Node[], key: number): Node => {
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

	throw new Error(`Узел ${String(key)} не найден`);
};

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

const withoutNode = (data: readonly Node[], key: number): Node[] => data
	.filter((node) => getKey(node) !== key)
	.map((node) => (node.items ? { ...node, items: withoutNode(node.items, key) } : { ...node }));

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const wait = (ms: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, ms);
});

const root = (container: ParentNode = document) => {
	const element = container.querySelector<HTMLElement>('[data-tree-view]');

	if (!element) {
		throw new Error('Корень дерева не найден');
	}

	return element;
};

const scroller = (container: ParentNode = document) => {
	const element = container.querySelector<HTMLElement>('[data-tree-scroller]');

	if (!element) {
		throw new Error('Область прокрутки дерева не найдена');
	}

	return element;
};

const itemElements = (container: ParentNode = document) =>
	[...container.querySelectorAll<HTMLElement>('[data-tree-item]')];

const maybeItemByKey = (key: number, container: ParentNode = document) =>
	container.querySelector<HTMLElement>(`[data-tree-item][data-key="${String(key)}"]`);

const itemByKey = (key: number, container: ParentNode = document) => {
	const element = maybeItemByKey(key, container);

	if (!element) {
		throw new Error(`Узел ${String(key)} не найден`);
	}

	return element;
};

const itemKeys = (container: ParentNode = document) =>
	itemElements(container).map((element) => element.getAttribute('data-key'));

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

const checkboxOf = (key: number) => {
	const input = itemByKey(key).querySelector<HTMLInputElement>('input[data-tree-checkbox]');

	if (!input) {
		throw new Error(`Флажок узла ${String(key)} не найден`);
	}

	return input;
};

const selectedKeys = (container: ParentNode = document) =>
	itemElements(container)
		.filter((element) => element.hasAttribute('data-selected') || element.getAttribute('aria-selected') === 'true')
		.map((element) => element.getAttribute('data-key'));

const normalizeKeys = (keys: readonly TreeKey[] | undefined) =>
	[...(keys ?? [])].map((key) => Number(key)).sort((left, right) => left - right);

const inScroller = (key: number) => {
	const item = maybeItemByKey(key);

	if (!item) {
		return false;
	}

	const itemRect = item.getBoundingClientRect();
	const areaRect = scroller().getBoundingClientRect();

	return itemRect.top >= areaRect.top - 2 && itemRect.bottom <= areaRect.bottom + 2;
};

const rowsSeparated = () => {
	const rows = [...itemElements()].sort((left, right) => (
		left.getBoundingClientRect().top - right.getBoundingClientRect().top
	));

	if (rows.length < 2) {
		return false;
	}

	return rows.every((row, index) => {
		if (index === 0) {
			return true;
		}

		const previous = rows[index - 1];

		if (!previous) {
			return true;
		}

		return previous.getBoundingClientRect().bottom <= row.getBoundingClientRect().top + 1;
	});
};

const pointer = (type: string, target: EventTarget, x: number, y: number, extra: PointerEventInit = {}) => {
	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		button: 0,
		buttons: type === 'pointerup' ? 0 : 1,
		pointerId: 1,
		pointerType: 'mouse',
		clientX: x,
		clientY: y,
		...extra
	}));
};

const centerOf = (element: Element) => {
	const rect = element.getBoundingClientRect();

	return {
		clientX: rect.left + rect.width / 2,
		clientY: rect.top + rect.height / 2
	};
};

const pointAt = (element: Element, place: TreeDropPosition) => {
	const rect = element.getBoundingClientRect();
	const ratio = place === 'before' ? 0.2 : place === 'after' ? 0.8 : 0.5;

	return {
		clientX: rect.left + rect.width / 2,
		clientY: rect.top + rect.height * ratio
	};
};

const startDrag = (fromElement: Element) => {
	const start = centerOf(fromElement);

	pointer('pointerdown', fromElement, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX + 10, start.clientY);

	return start;
};

const moveTo = (toElement: Element, place: TreeDropPosition) => {
	const point = pointAt(toElement, place);

	pointer('pointermove', document, point.clientX, point.clientY);

	return point;
};

const dragTo = (fromElement: Element, toElement: Element, place: TreeDropPosition) => {
	startDrag(fromElement);
	const point = moveTo(toElement, place);

	pointer('pointerup', document, point.clientX, point.clientY);

	return point;
};

const clickAt = async (element: Element) => {
	const point = centerOf(element);

	await userEvent.pointer({ keys: '[MouseLeft]', coords: { x: point.clientX, y: point.clientY } });
};

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('TV-1: до раскрытия видны только корни, стрелка есть только у узлов с детьми', async () => {
	await render(<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText}/>);

	expect(itemKeys()).toEqual(['1', '2', '3']);
	expect(itemByKey(1).getAttribute('aria-level')).toBe('1');
	expect(itemByKey(2).getAttribute('aria-level')).toBe('1');
	expect(itemByKey(3).getAttribute('aria-level')).toBe('1');
	expect(itemByKey(1).querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(itemByKey(3).querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(itemByKey(2).querySelector('[data-tree-toggle]')).toBeNull();
});

test('TV-1: уровень и отступ растут с вложенностью, лист стоит на отступе корня', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={[1]}
		/>
	);

	expect(itemByKey(1).getAttribute('aria-level')).toBe('1');
	expect(itemByKey(11).getAttribute('aria-level')).toBe('2');
	expect(textLeft(11)).toBeGreaterThan(textLeft(1));
	expect(Math.abs(textLeft(2) - textLeft(1))).toBeLessThanOrEqual(1);
});

test('TV-1: renderItem получает состояние узла и заменяет текст своей разметкой', async () => {
	const states = new Map<number, TreeItemState>();
	const renderItem = (node: Node, state: TreeItemState) => {
		states.set(node.id, { ...state });

		return <span data-item-render={node.id}>{`Своё: ${node.text}`}</span>;
	};

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			renderItem={renderItem}
			defaultExpandedKeys={[1]}
			defaultSelectedKey={2}
			checkboxes
			defaultCheckedKeys={[12]}
		/>
	);

	expect(states.get(1)).toEqual({
		level: 0,
		hasChildren: true,
		expanded: true,
		selected: false,
		checked: false,
		indeterminate: false
	});
	expect(states.get(2)).toEqual({
		level: 0,
		hasChildren: false,
		expanded: false,
		selected: true,
		checked: false,
		indeterminate: false
	});
	expect(states.get(11)).toEqual({
		level: 1,
		hasChildren: true,
		expanded: false,
		selected: false,
		checked: false,
		indeterminate: false
	});
	expect(states.get(12)).toEqual({
		level: 1,
		hasChildren: false,
		expanded: false,
		selected: false,
		checked: true,
		indeterminate: false
	});
	expect(itemByKey(1).querySelector('[data-item-render="1"]')).not.toBeNull();
	expect(itemByKey(2).querySelector('[data-item-render="2"]')).not.toBeNull();
	expect(itemByKey(2).textContent).toContain('Своё: Фото');
});

test('TV-2: клик по стрелке раскрывает и сворачивает узел и не меняет выбор', async () => {
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultSelectedKey={2}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeItemByKey(11)).not.toBeNull();
	expect(maybeItemByKey(12)).not.toBeNull();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeItemByKey(11)).toBeNull();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-2: двойной клик по тексту узла с детьми раскрывает и сворачивает его', async () => {
	await render(<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText}/>);

	await userEvent.dblClick(textOf(3));
	await frames();
	expect(maybeItemByKey(31)).not.toBeNull();
	expect(itemByKey(3).getAttribute('aria-expanded')).toBe('true');

	await userEvent.dblClick(textOf(3));
	await frames();
	expect(maybeItemByKey(31)).toBeNull();
});

test('TV-2: раскрытый потомок остаётся раскрытым после сворачивания и раскрытия родителя', async () => {
	await render(<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText}/>);

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeItemByKey(11)).not.toBeNull();

	await userEvent.click(toggleOf(11));
	await frames();
	expect(maybeItemByKey(111)).not.toBeNull();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeItemByKey(11)).toBeNull();
	expect(maybeItemByKey(111)).toBeNull();

	await userEvent.click(toggleOf(1));
	await frames();
	expect(maybeItemByKey(111)).not.toBeNull();
	expect(itemByKey(11).getAttribute('aria-expanded')).toBe('true');
});

test('TV-3: defaultExpandedKeys раскрывает узел сразу', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={[1]}
		/>
	);

	expect(maybeItemByKey(11)).not.toBeNull();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
});

test('TV-3: управляемый expandedKeys не меняет вид без нового значения страницы', async () => {
	const onExpandedChange = vi.fn<(keys: readonly TreeKey[]) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			expandedKeys={[1]}
			onExpandedChange={onExpandedChange}
		/>
	);

	await userEvent.click(toggleOf(1));
	await frames();
	expect(onExpandedChange).toHaveBeenLastCalledWith([]);
	expect(maybeItemByKey(11)).not.toBeNull();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
});

test('TV-3: новые data с теми же ключами сохраняют раскрытие', async () => {
	const view = (data: readonly Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={[1]}
		/>
	);
	const screen = await render(view(makeTree()));

	await userEvent.click(toggleOf(11));
	await frames();
	expect(maybeItemByKey(111)).not.toBeNull();

	await screen.rerender(view(makeTree()));
	await frames();
	expect(maybeItemByKey(111)).not.toBeNull();
	expect(itemByKey(11).getAttribute('aria-expanded')).toBe('true');
});

test('TV-3: вернувшийся после пропажи раскрытый узел снова раскрыт', async () => {
	const view = (data: readonly Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
		/>
	);
	const screen = await render(view(makeTree()));

	await userEvent.click(toggleOf(3));
	await frames();
	expect(maybeItemByKey(31)).not.toBeNull();
	await screen.rerender(view(withoutNode(makeTree(), 3)));
	await frames();
	expect(maybeItemByKey(3)).toBeNull();
	await screen.rerender(view(makeTree()));
	await frames();
	expect(maybeItemByKey(31)).not.toBeNull();
	expect(itemByKey(3).getAttribute('aria-expanded')).toBe('true');
});

test('TV-4: большое дерево рисует меньше 100 строк, соседи знают свой номер и общее число', async () => {
	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(() => maybeItemByKey(1001) !== null).toBe(true);
	expect(itemElements().length).toBeLessThan(100);
	expect(itemByKey(1001).getAttribute('aria-setsize')).toBe('100');
	expect(itemByKey(1001).getAttribute('aria-posinset')).toBe('2');
});

test('TV-4: прокрутка большого дерева доходит до последнего листа', async () => {
	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(() => {
		const area = scroller();

		area.scrollTop = area.scrollHeight;

		return inScroller(lastLeafId);
	}, { timeout: 2000 }).toBe(true);
	expect(maybeItemByKey(lastLeafId)?.textContent).toContain('Лист 100.100');
});

test('TV-4: строки разной высоты не наезжают друг на друга', async () => {
	const flatKeys = bigTree.flatMap((node) => [
		getKey(node),
		...(getChildren(node) ?? []).map(getKey)
	]);
	const tallKeys = new Set(flatKeys.filter((_, index) => index % 3 === 0));
	const renderItem = (node: Node) => {
		if (tallKeys.has(node.id)) {
			return (
				<div style={{ lineHeight: '18px' }}>
					{node.text}
					<br/>
					Строка два
					<br/>
					Строка три
				</div>
			);
		}

		return <span>{node.text}</span>;
	};

	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			renderItem={renderItem}
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(rowsSeparated, { timeout: 2000 }).toBe(true);
	const heights = itemElements().map((element) => element.getBoundingClientRect().height);

	expect(Math.max(...heights)).toBeGreaterThan(Math.min(...heights));
});

test('TV-4: большое дерево открывается и показывает первую строку быстрее 2000 мс', async () => {
	const startedAt = performance.now();

	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);
	await expect.poll(() => document.querySelector('[data-tree-item]') !== null, { timeout: 2000 }).toBe(true);

	expect(performance.now() - startedAt).toBeLessThan(2000);
});

test('TV-5: клик по тексту выбирает узел, повторный клик выбор не снимает', async () => {
	const data = makeTree();
	const node2 = findNode(data, 2);
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	await userEvent.click(textOf(2));
	await frames();
	expect(itemByKey(2).hasAttribute('data-selected')).toBe(true);
	expect(itemByKey(2).getAttribute('aria-selected')).toBe('true');
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, node2);

	await userEvent.click(textOf(2));
	await frames();
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(selectedKeys()).toEqual(['2']);
});

test('TV-5: управляемый selectedKey подсвечивает узел от страницы', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			selectedKey={2}
		/>
	);

	expect(itemByKey(2).hasAttribute('data-selected')).toBe(true);
	expect(itemByKey(2).getAttribute('aria-selected')).toBe('true');
	expect(selectedKeys()).toEqual(['2']);
});

test('TV-5: selectable false не выбирает кликом и убирает aria-selected', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable={false}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	await userEvent.click(textOf(2));
	await frames();
	expect(itemByKey(2).hasAttribute('aria-selected')).toBe(false);
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-5: клик по кнопке внутри renderItem не выбирает узел', async () => {
	const onSelectedKeyChange = vi.fn();
	const renderItem = (node: Node) => (
		<div>
			<span>{node.text}</span>
			<button type='button'>Удалить {node.text}</button>
		</div>
	);

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			renderItem={renderItem}
			selectable
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);
	const button = itemByKey(2).querySelector('button');

	if (!(button instanceof HTMLButtonElement)) {
		throw new Error('Кнопка узла не найдена');
	}

	await userEvent.click(button);
	await frames();
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-6: пропавший выбранный узел снимает выбор и сообщает странице', async () => {
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();
	const view = (data: readonly Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultSelectedKey={2}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);
	const screen = await render(view(makeTree()));

	expect(selectedKeys()).toEqual(['2']);
	await screen.rerender(view(withoutNode(makeTree(), 2)));
	await expect.poll(() => onSelectedKeyChange.mock.calls.length).toBe(1);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(null, null);
	expect(selectedKeys()).toEqual([]);
});

test('TV-7: новый selectedKey прокручивает большое дерево к последнему листу', async () => {
	const view = (selectedKey: TreeKey | null) => (
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={bigRootKeys}
			height={300}
			selectedKey={selectedKey}
		/>
	);
	const screen = await render(view(null));

	await expect.poll(() => maybeItemByKey(1) !== null).toBe(true);
	await screen.rerender(view(lastLeafId));
	await expect.poll(() => inScroller(lastLeafId), { timeout: 3000 }).toBe(true);
	expect(maybeItemByKey(lastLeafId)).not.toBeNull();
	expect(scroller().scrollTop).toBeGreaterThan(0);
});

test('TV-8: у каждого узла есть флажок, клик по нему меняет только отметку', async () => {
	const data = makeTree();
	const onCheckedChange = vi.fn<(keys: readonly TreeKey[], details: TreeCheckedDetails) => void>();
	const onSelectedKeyChange = vi.fn();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			defaultExpandedKeys={[1, 11, 3]}
			onCheckedChange={onCheckedChange}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	expect(itemElements().every((element) => element.querySelector('input[data-tree-checkbox]') !== null)).toBe(true);

	await userEvent.click(checkboxOf(2));
	await frames();
	expect(checkboxOf(2).checked).toBe(true);
	expect(onCheckedChange).toHaveBeenCalledOnce();
	expect(onCheckedChange).toHaveBeenLastCalledWith([2], { indeterminateKeys: [] });
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-8: клик по тексту не меняет флажок', async () => {
	const onCheckedChange = vi.fn();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			onCheckedChange={onCheckedChange}
		/>
	);

	await userEvent.click(textOf(2));
	await frames();
	expect(checkboxOf(2).checked).toBe(false);
	expect(onCheckedChange).not.toHaveBeenCalled();
});

test('TV-8: без checkChildren отметка узла не отмечает его детей', async () => {
	const onCheckedChange = vi.fn();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			defaultExpandedKeys={[1]}
			onCheckedChange={onCheckedChange}
		/>
	);

	await userEvent.click(checkboxOf(1));
	await frames();
	expect(checkboxOf(1).checked).toBe(true);
	expect(checkboxOf(11).checked).toBe(false);
	expect(checkboxOf(12).checked).toBe(false);
	expect(onCheckedChange).toHaveBeenLastCalledWith([1], { indeterminateKeys: [] });
});

test('TV-8: defaultCheckedKeys отмечает переданные узлы', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			defaultExpandedKeys={[1]}
			defaultCheckedKeys={[12]}
		/>
	);

	expect(checkboxOf(12).checked).toBe(true);
	expect(checkboxOf(11).checked).toBe(false);
	expect(checkboxOf(1).checked).toBe(false);
});

test('TV-9: checkChildren отмечает потомков, снятие делает предков промежуточными', async () => {
	const onCheckedChange = vi.fn<(keys: readonly TreeKey[], details: TreeCheckedDetails) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			checkChildren
			defaultExpandedKeys={[1, 11, 3]}
			onCheckedChange={onCheckedChange}
		/>
	);

	await userEvent.click(checkboxOf(1));
	await frames();
	expect(checkboxOf(1).checked).toBe(true);
	expect(checkboxOf(11).checked).toBe(true);
	expect(checkboxOf(111).checked).toBe(true);
	expect(checkboxOf(112).checked).toBe(true);
	expect(checkboxOf(12).checked).toBe(true);
	expect(checkboxOf(2).checked).toBe(false);
	expect(checkboxOf(31).checked).toBe(false);

	const checkedCall = onCheckedChange.mock.lastCall;

	expect(normalizeKeys(checkedCall?.[0])).toEqual([1, 11, 12, 111, 112]);
	expect(normalizeKeys(checkedCall?.[1].indeterminateKeys)).toEqual([]);

	await userEvent.click(checkboxOf(111));
	await frames();
	expect(checkboxOf(111).checked).toBe(false);
	expect(checkboxOf(112).checked).toBe(true);
	expect(checkboxOf(11).indeterminate).toBe(true);
	expect(checkboxOf(1).indeterminate).toBe(true);
	expect(itemByKey(11).getAttribute('aria-checked')).toBe('mixed');
	expect(itemByKey(1).getAttribute('aria-checked')).toBe('mixed');

	const uncheckedCall = onCheckedChange.mock.lastCall;
	const uncheckedKeys = normalizeKeys(uncheckedCall?.[0]);

	expect(uncheckedKeys).not.toContain(1);
	expect(uncheckedKeys).not.toContain(11);
	expect(uncheckedKeys).not.toContain(111);
	expect(normalizeKeys(uncheckedCall?.[1].indeterminateKeys)).toEqual([1, 11]);
});

test('TV-9: checkedKeys с ключом узла с детьми отмечает его потомков', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			checkChildren
			defaultExpandedKeys={[1, 11]}
			checkedKeys={[11]}
		/>
	);

	expect(checkboxOf(11).checked).toBe(true);
	expect(checkboxOf(111).checked).toBe(true);
	expect(checkboxOf(112).checked).toBe(true);
	expect(checkboxOf(12).checked).toBe(false);
	expect(itemByKey(11).getAttribute('aria-checked')).toBe('true');
	expect(checkboxOf(1).indeterminate).toBe(true);
	expect(itemByKey(1).getAttribute('aria-checked')).toBe('mixed');
});

test('TV-9: отметка детей по одной делает родителя отмеченным', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			checkChildren
			defaultExpandedKeys={[1, 11]}
		/>
	);

	await userEvent.click(checkboxOf(111));
	await frames();
	expect(checkboxOf(11).indeterminate).toBe(true);
	expect(itemByKey(11).getAttribute('aria-checked')).toBe('mixed');

	await userEvent.click(checkboxOf(112));
	await frames();
	expect(checkboxOf(11).checked).toBe(true);
	expect(checkboxOf(11).indeterminate).toBe(false);
	expect(itemByKey(11).getAttribute('aria-checked')).toBe('true');
	expect(checkboxOf(1).indeterminate).toBe(true);
});

test('TV-10: Tab фокусирует первый узел, второй Tab уходит из дерева', async () => {
	await render(
		<>
			<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText} selectable/>
			<button type='button' data-after>После</button>
		</>
	);
	const after = document.querySelector<HTMLButtonElement>('[data-after]');

	if (!after) {
		throw new Error('Кнопка после дерева не найдена');
	}

	await userEvent.tab();
	expect(document.activeElement).toBe(itemByKey(1));
	await userEvent.tab();
	expect(document.activeElement).toBe(after);
});

test('TV-10: Tab фокусирует выбранный узел', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultSelectedKey={2}
		/>
	);

	expect(itemByKey(1).tabIndex).toBe(-1);
	expect(itemByKey(2).tabIndex).toBe(0);
	await userEvent.tab();
	expect(document.activeElement).toBe(itemByKey(2));
});

test('TV-10: стрелки вниз и вверх переходят по видимым узлам и выбирают их', async () => {
	const data = makeTree();
	const node1 = findNode(data, 1);
	const node2 = findNode(data, 2);
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	itemByKey(1).focus();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(2));
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, node2);

	await userEvent.keyboard('{ArrowUp}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(1));
	expect(selectedKeys()).toEqual(['1']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(1, node1);
});

test('TV-10: стрелка вправо раскрывает свёрнутый узел, затем переходит к ребёнку', async () => {
	const data = makeTree();
	const node11 = findNode(data, 11);
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	itemByKey(1).focus();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('true');
	expect(maybeItemByKey(11)).not.toBeNull();
	expect(document.activeElement).toBe(itemByKey(1));

	await userEvent.keyboard('{ArrowRight}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(11));
	expect(selectedKeys()).toEqual(['11']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(11, node11);
});

test('TV-10: стрелка влево переходит к родителю, затем сворачивает раскрытый узел', async () => {
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultExpandedKeys={[1]}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	itemByKey(11).focus();
	await userEvent.keyboard('{ArrowLeft}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(1));
	expect(selectedKeys()).toEqual(['1']);

	await userEvent.keyboard('{ArrowLeft}');
	await frames();
	expect(maybeItemByKey(11)).toBeNull();
	expect(itemByKey(1).getAttribute('aria-expanded')).toBe('false');
	expect(document.activeElement).toBe(itemByKey(1));
});

test('TV-10: Home и End переводят к первому и последнему видимому узлу', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultExpandedKeys={[1]}
		/>
	);

	itemByKey(2).focus();
	await userEvent.keyboard('{End}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(3));
	expect(selectedKeys()).toEqual(['3']);

	await userEvent.keyboard('{Home}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(1));
	expect(selectedKeys()).toEqual(['1']);
});

test('TV-10: End на большом дереве фокусирует и прокручивает к последнему листу', async () => {
	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(() => maybeItemByKey(1) !== null).toBe(true);
	itemByKey(1).focus();
	await userEvent.keyboard('{End}');
	await frames();
	await expect.poll(() => document.activeElement?.getAttribute('data-key'), { timeout: 3000 })
		.toBe(String(lastLeafId));
	await expect.poll(() => inScroller(lastLeafId), { timeout: 3000 }).toBe(true);
	expect(maybeItemByKey(lastLeafId)).not.toBeNull();
});

test('TV-10: Enter выбирает узел', async () => {
	const data = makeTree();
	const node2 = findNode(data, 2);
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	itemByKey(2).focus();
	await userEvent.keyboard('{Enter}');
	await frames();
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, node2);
});

test('TV-10: пробел с флажками меняет флажок и не выбирает узел', async () => {
	const onCheckedChange = vi.fn<(keys: readonly TreeKey[], details: TreeCheckedDetails) => void>();
	const onSelectedKeyChange = vi.fn();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			checkboxes
			onCheckedChange={onCheckedChange}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	itemByKey(2).focus();
	await userEvent.keyboard(' ');
	await frames();
	expect(checkboxOf(2).checked).toBe(true);
	expect(onCheckedChange).toHaveBeenLastCalledWith([2], { indeterminateKeys: [] });
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-10: пробел без флажков выбирает узел', async () => {
	const data = makeTree();
	const node2 = findNode(data, 2);
	const onSelectedKeyChange = vi.fn<(key: TreeKey | null, node: Node | null) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	itemByKey(2).focus();
	await userEvent.keyboard(' ');
	await frames();
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, node2);
});

test('TV-10: при selectable false стрелки двигают фокус, но не выбирают', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable={false}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	await userEvent.tab();
	expect(document.activeElement).toBe(itemByKey(1));
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(2));
	expect(itemByKey(2).hasAttribute('aria-selected')).toBe(false);
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-11: во время переноса показываются позиция и признак переноса у корня', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
		/>
	);

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await expect.poll(() => root().hasAttribute('data-dragging')).toBe(true);
	await expect.poll(() => itemByKey(3).getAttribute('data-drop-position')).toBe('inside');
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
});

test('TV-11: позиция переноса зависит от четверти строки цели', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
		/>
	);

	startDrag(itemByKey(2));
	moveTo(itemByKey(3), 'before');
	await expect.poll(() => itemByKey(3).getAttribute('data-drop-position')).toBe('before');

	moveTo(itemByKey(3), 'inside');
	await expect.poll(() => itemByKey(3).getAttribute('data-drop-position')).toBe('inside');

	const point = moveTo(itemByKey(3), 'after');

	await expect.poll(() => itemByKey(3).getAttribute('data-drop-position')).toBe('after');
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
});

test('TV-11: перенос узла в собственного потомка запрещён', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			defaultExpandedKeys={[1]}
			onDrop={onDrop}
		/>
	);

	startDrag(itemByKey(1));
	const point = moveTo(itemByKey(11), 'inside');

	await expect.poll(() => itemByKey(11).hasAttribute('data-drop-denied')).toBe(true);
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TV-11: canDrop false запрещает место и отменяет отпускание', async () => {
	const canDrop = vi.fn<(node: Node, target: Node, position: TreeDropPosition) => boolean>(() => false);
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			canDrop={canDrop}
			onDrop={onDrop}
		/>
	);

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await expect.poll(() => itemByKey(3).hasAttribute('data-drop-denied')).toBe(true);
	expect(canDrop).toHaveBeenCalled();
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TV-11: Escape отменяет перенос, снимает признак переноса и не вызывает onDrop', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			onDrop={onDrop}
		/>
	);

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await expect.poll(() => root().hasAttribute('data-dragging')).toBe(true);
	await userEvent.keyboard('{Escape}');
	await frames();
	expect(root().hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TV-11: без draggable перенос не начинается', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			onDrop={onDrop}
		/>
	);

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await frames();
	expect(root().hasAttribute('data-dragging')).toBe(false);
	expect(itemByKey(3).hasAttribute('data-drop-position')).toBe(false);
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TV-12: задержка над свёрнутым узлом раскрывает его', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
		/>
	);

	startDrag(itemByKey(2));
	moveTo(itemByKey(3), 'inside');
	await wait(200);
	expect(maybeItemByKey(31)).toBeNull();
	await expect.poll(() => maybeItemByKey(31) !== null, { timeout: 2000 }).toBe(true);
	expect(itemByKey(3).getAttribute('aria-expanded')).toBe('true');
	await userEvent.keyboard('{Escape}');
	await frames();
});

test('TV-12: у нижнего края дерево прокручивается само во время переноса', async () => {
	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(() => maybeItemByKey(1) !== null).toBe(true);
	const area = scroller();

	expect(area.scrollHeight).toBeGreaterThan(area.clientHeight);
	startDrag(itemByKey(1));
	const rect = area.getBoundingClientRect();

	pointer('pointermove', document, rect.left + rect.width / 2, rect.bottom - 5);
	await expect.poll(() => area.scrollTop, { timeout: 2000 }).toBeGreaterThan(0);
	await userEvent.keyboard('{Escape}');
	await frames();
});

test('TV-13: перенос после узла сообщает onDrop и не меняет порядок без новых data', async () => {
	const data = makeTree();
	const node2 = findNode(data, 2);
	const node3 = findNode(data, 3);
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			onDrop={onDrop}
		/>
	);

	dragTo(itemByKey(2), itemByKey(3), 'after');
	await frames();
	expect(onDrop).toHaveBeenCalledOnce();
	expect(onDrop).toHaveBeenLastCalledWith({ node: node2, target: node3, position: 'after' });
	expect(itemKeys()).toEqual(['1', '2', '3']);
});

test('TV-13: после перестановки данных выбор и отметка остаются у ключа', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();
	const view = (data: readonly Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			checkboxes
			draggable
			defaultExpandedKeys={[3]}
			defaultSelectedKey={2}
			defaultCheckedKeys={[2]}
			onDrop={onDrop}
		/>
	);
	const screen = await render(view(makeTree()));

	dragTo(itemByKey(2), itemByKey(3), 'after');
	await frames();
	expect(onDrop).toHaveBeenCalledOnce();
	await screen.rerender(view(makeMovedTree()));
	await frames();
	expect(itemByKey(2).getAttribute('aria-level')).toBe('2');
	expect(itemByKey(2).hasAttribute('data-selected')).toBe(true);
	expect(itemByKey(2).getAttribute('aria-selected')).toBe('true');
	expect(checkboxOf(2).checked).toBe(true);
});

test('TV-14: правый клик выбирает узел и вызывает onItemContextMenu', async () => {
	const data = makeTree();
	const node12 = findNode(data, 12);
	const onItemContextMenu = vi.fn<(node: Node, event: ReactMouseEvent<HTMLElement>) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={[1]}
			onItemContextMenu={onItemContextMenu}
		/>
	);

	textOf(12).dispatchEvent(new MouseEvent('contextmenu', {
		bubbles: true,
		cancelable: true,
		clientX: 30,
		clientY: 40
	}));
	await frames();
	expect(itemByKey(12).hasAttribute('data-selected')).toBe(true);
	expect(itemByKey(12).getAttribute('aria-selected')).toBe('true');
	expect(onItemContextMenu).toHaveBeenCalledOnce();
	const [calledNode, calledEvent] = onItemContextMenu.mock.lastCall ?? [];

	expect(calledNode).toBe(node12);
	expect(calledEvent?.type).toBe('contextmenu');
});

test('TV-14: при selectable false правый клик не выбирает, но меню вызывается', async () => {
	const data = makeTree();
	const node12 = findNode(data, 12);
	const onItemContextMenu = vi.fn<(node: Node, event: ReactMouseEvent<HTMLElement>) => void>();

	await render(
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable={false}
			defaultExpandedKeys={[1]}
			onItemContextMenu={onItemContextMenu}
		/>
	);

	textOf(12).dispatchEvent(new MouseEvent('contextmenu', {
		bubbles: true,
		cancelable: true,
		clientX: 30,
		clientY: 40
	}));
	await frames();
	expect(selectedKeys()).toEqual([]);
	expect(itemByKey(12).hasAttribute('data-selected')).toBe(false);
	expect(onItemContextMenu).toHaveBeenCalledOnce();
	expect(onItemContextMenu.mock.lastCall?.[0]).toBe(node12);
});

test('TV-15: без узлов и загрузки показан встроенный текст пустого дерева', async () => {
	await render(<TreeView data={[]} getKey={getKey} getChildren={getChildren} getText={getText}/>);
	const empty = document.querySelector<HTMLElement>('[data-tree-empty]');

	expect(empty).not.toBeNull();
	expect(empty?.textContent.trim()).toBe('Нет записей для отображения');
});

test('TV-15: emptyText заменяет текст и может быть разметкой с кнопкой', async () => {
	const onRetry = vi.fn();
	const view = (emptyText: ReactNode) => (
		<TreeView
			data={[]}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			emptyText={emptyText}
		/>
	);
	const screen = await render(view('Ничего нет'));

	expect(document.querySelector('[data-tree-empty]')?.textContent.trim()).toBe('Ничего нет');
	await screen.rerender(view(<span>Ошибка <button type='button' onClick={onRetry}>Повторить</button></span>));
	const empty = document.querySelector<HTMLElement>('[data-tree-empty]');
	const retry = page.getByRole('button', { name: 'Повторить' });

	expect(empty?.textContent).toContain('Ошибка');
	await expect.element(retry).toBeVisible();
	await userEvent.click(retry.element());
	expect(onRetry).toHaveBeenCalledOnce();
});

test('TV-16: под загрузкой узлы под слоем, статус есть, клик не выбирает', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			loading
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	expect(root().hasAttribute('data-loading')).toBe(true);
	expect(maybeItemByKey(2)).not.toBeNull();
	await expect.element(page.getByRole('status', { name: 'Загрузка…' })).toBeInTheDocument();
	await clickAt(itemByKey(2));
	await frames();
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('TV-16: при пустых данных и загрузке текста пустого дерева нет', async () => {
	await render(
		<TreeView
			data={[]}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			loading
		/>
	);

	expect(root().hasAttribute('data-loading')).toBe(true);
	expect(document.querySelector('[data-tree-empty]')).toBeNull();
	await expect.element(page.getByRole('status', { name: 'Загрузка…' })).toBeInTheDocument();
});

test('TV-17: disabled не даёт раскрыть, выбрать, отметить и перенести узел', async () => {
	const onSelectedKeyChange = vi.fn();
	const onCheckedChange = vi.fn();
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			checkboxes
			draggable
			disabled
			onSelectedKeyChange={onSelectedKeyChange}
			onCheckedChange={onCheckedChange}
			onDrop={onDrop}
		/>
	);

	expect(root().hasAttribute('data-disabled')).toBe(true);
	expect(root().getAttribute('tabindex')).not.toBe('0');
	expect(root().querySelector('[tabindex="0"]')).toBeNull();

	await clickAt(toggleOf(1));
	await frames();
	expect(maybeItemByKey(11)).toBeNull();

	await clickAt(textOf(2));
	await frames();
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();

	await clickAt(checkboxOf(2));
	await frames();
	expect(checkboxOf(2).checked).toBe(false);
	expect(onCheckedChange).not.toHaveBeenCalled();

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await frames();
	expect(root().hasAttribute('data-dragging')).toBe(false);
	expect(itemByKey(3).hasAttribute('data-drop-position')).toBe(false);
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TV-18: новые data с теми же ключами сохраняют фокус на узле', async () => {
	const view = (data: readonly Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultExpandedKeys={[1]}
		/>
	);
	const screen = await render(view(makeTree()));

	itemByKey(12).focus();
	expect(document.activeElement).toBe(itemByKey(12));

	await screen.rerender(view(makeTree()));
	await frames();
	await expect.poll(() => document.activeElement?.getAttribute('data-key')).toBe('12');
});

test('TV-18: после пропажи узла с фокусом tabIndex 0 переходит к выбранному', async () => {
	const view = (data: readonly Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultExpandedKeys={[1]}
			defaultSelectedKey={2}
		/>
	);
	const screen = await render(view(makeTree()));

	itemByKey(12).focus();
	await screen.rerender(view(withoutNode(makeTree(), 12)));
	await frames();
	expect(maybeItemByKey(12)).toBeNull();
	expect(itemByKey(2).tabIndex).toBe(0);
	expect(itemByKey(1).tabIndex).toBe(-1);
});

test('TV-18: без выбранного узла tabIndex 0 переходит к первому узлу', async () => {
	const view = (data: readonly Node[]) => (
		<TreeView
			data={data}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			selectable
			defaultExpandedKeys={[1]}
		/>
	);
	const screen = await render(view(makeTree()));

	itemByKey(12).focus();
	await screen.rerender(view(withoutNode(makeTree(), 12)));
	await frames();
	expect(maybeItemByKey(12)).toBeNull();
	expect(itemByKey(1).tabIndex).toBe(0);
	expect(itemByKey(2).tabIndex).toBe(-1);
});

test('TV-2: двойной клик по листу ничего не раскрывает', async () => {
	const onExpandedChange = vi.fn();

	await render(<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText} onExpandedChange={onExpandedChange}/>);

	await userEvent.dblClick(textOf(2));
	await frames();
	expect(onExpandedChange).not.toHaveBeenCalled();
});

test('TV-3: ключ листа в раскрытых ничего не ломает', async () => {
	const renderItem = vi.fn((node: Node, state: { expanded: boolean }) => `${node.text}:${String(state.expanded)}`);

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			renderItem={renderItem}
			defaultExpandedKeys={[2]}
		/>
	);

	expect(itemByKey(2).hasAttribute('aria-expanded')).toBe(false);
	expect(textOf(2).textContent).toBe('Фото:false');
});

test('TV-8: отметка пропавшего узла сохраняется вместе с новыми', async () => {
	const onCheckedChange = vi.fn();
	const withoutPhoto = tree.filter((node) => node.id !== 2);

	await render(
		<TreeView
			data={withoutPhoto}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			checkboxes
			checkChildren
			defaultCheckedKeys={[2]}
			onCheckedChange={onCheckedChange}
		/>
	);

	await userEvent.click(checkboxOf(3));
	await frames();
	expect(onCheckedChange).toHaveBeenCalledTimes(1);
	expect([...(onCheckedChange.mock.calls[0]?.[0] as number[])].sort((a, b) => a - b)).toEqual([2, 3, 31]);
});

test('TV-4: строка с фокусом остаётся в разметке, когда её прокрутили', async () => {
	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(() => maybeItemByKey(1) !== null).toBe(true);
	itemByKey(1).focus();
	scroller().scrollTop = scroller().scrollHeight;
	await expect.poll(() => inScroller(lastLeafId), { timeout: 2000 }).toBe(true);
	expect(maybeItemByKey(1)).not.toBeNull();
	expect(document.activeElement?.getAttribute('data-key')).toBe('1');
});

test('TV-10: после прокрутки колесом в разметке остаётся узел, в который входит Tab', async () => {
	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(() => maybeItemByKey(1) !== null).toBe(true);
	scroller().scrollTop = scroller().scrollHeight / 2;
	await expect.poll(() => maybeItemByKey(1) === null || itemElements().length < 100, { timeout: 2000 }).toBe(true);
	await frames();
	expect(root().querySelector('[data-tree-item][tabindex="0"]')?.getAttribute('data-key')).toBe('1');
});

test('TV-10: после клика по стрелке клавиши продолжают двигать выбор', async () => {
	await render(<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText}/>);

	await clickAt(toggleOf(1));
	await expect.poll(() => maybeItemByKey(11) !== null).toBe(true);
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	expect(document.activeElement?.closest('[data-tree-item]')?.getAttribute('data-key')).toBe('11');
	expect(selectedKeys()).toEqual(['11']);
});

test('TV-10: после клика по флажку клавиши продолжают двигать выбор', async () => {
	await render(<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText} checkboxes/>);

	await clickAt(checkboxOf(2));
	await expect.poll(() => checkboxOf(2).checked).toBe(true);
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	expect(selectedKeys()).toEqual(['3']);
});

test('TV-17: в выключенном fieldset узлы не выбираются, не раскрываются, не отмечаются и не переносятся', async () => {
	const onSelectedKeyChange = vi.fn();
	const onCheckedChange = vi.fn();
	const onExpandedChange = vi.fn();
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();
	const onItemContextMenu = vi.fn();

	await render(
		<fieldset disabled>
			<TreeView
				data={tree}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				checkboxes
				draggable
				onSelectedKeyChange={onSelectedKeyChange}
				onCheckedChange={onCheckedChange}
				onExpandedChange={onExpandedChange}
				onDrop={onDrop}
				onItemContextMenu={onItemContextMenu}
			/>
		</fieldset>
	);

	await clickAt(textOf(2));
	await userEvent.dblClick(textOf(1));
	await userEvent.click(textOf(3), { button: 'right' });
	await clickAt(toggleOf(1));
	itemByKey(2).focus();
	await userEvent.keyboard(' ');
	await userEvent.keyboard('{ArrowRight}');
	await userEvent.keyboard('{ArrowDown}');
	dragTo(itemByKey(2), itemByKey(3), 'inside');
	await frames();
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
	expect(onCheckedChange).not.toHaveBeenCalled();
	expect(onExpandedChange).not.toHaveBeenCalled();
	expect(onDrop).not.toHaveBeenCalled();
	expect(onItemContextMenu).not.toHaveBeenCalled();
});

test('TV-17: disabled не пускает Tab и клик в разметку renderItem', async () => {
	const onClick = vi.fn();

	await render(
		<>
			<button type='button'>До</button>
			<TreeView
				data={tree}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				disabled
				renderItem={(node) => <button type='button' onClick={onClick}>{node.text}</button>}
			/>
			<button type='button'>После</button>
		</>
	);

	await userEvent.click(page.getByRole('button', { name: 'До' }));
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement?.textContent).toBe('После');
	expect(scroller().inert).toBe(true);
	expect(onClick).not.toHaveBeenCalled();
});

test('TV-8: флажок дерева не снимает ошибку поля, в котором стоит дерево', async () => {
	const onErrorClear = vi.fn();
	const onCheckedChange = vi.fn();

	await render(
		<Field.Root error='Выберите раздел' onErrorClear={onErrorClear}>
			<TreeView
				data={tree}
				getKey={getKey}
				getChildren={getChildren}
				getText={getText}
				checkboxes
				onCheckedChange={onCheckedChange}
			/>
		</Field.Root>
	);

	await clickAt(checkboxOf(2));
	await expect.poll(() => onCheckedChange.mock.calls.length).toBe(1);
	expect(onErrorClear).not.toHaveBeenCalled();
});

test('TV-6: выбор видимого узла не обходит всё дерево', async () => {
	let calls = 0;
	const countedGetKey = (node: Node) => {
		calls += 1;

		return node.id;
	};

	await render(
		<TreeView
			data={bigTree}
			getKey={countedGetKey}
			getChildren={getChildren}
			getText={getText}
			defaultExpandedKeys={bigRootKeys}
			height={300}
		/>
	);

	await expect.poll(() => maybeItemByKey(1) !== null).toBe(true);
	itemByKey(1).focus();
	await frames();
	calls = 0;
	await userEvent.keyboard('{End}');
	await expect.poll(() => selectedKeys()).toEqual([String(lastLeafId)]);
	expect(calls).toBeLessThan(1000);
});

test('TV-5: узел со значением 0 выбирается и отмечается', async () => {
	const onSelectedKeyChange = vi.fn();
	const onCheckedChange = vi.fn();
	const numbers = [0, 1] as const;

	await render(
		<TreeView
			data={numbers}
			getKey={(value) => value}
			getText={(value) => `Число ${String(value)}`}
			checkboxes
			checkChildren
			onSelectedKeyChange={onSelectedKeyChange}
			onCheckedChange={onCheckedChange}
		/>
	);

	await clickAt(itemByKey(0).querySelector('[data-tree-text]') ?? itemByKey(0));
	await frames();
	expect(onSelectedKeyChange.mock.calls).toEqual([[0, 0]]);
	expect(selectedKeys()).toEqual(['0']);

	await clickAt(checkboxOf(0));
	await expect.poll(() => onCheckedChange.mock.calls.length).toBe(1);
	expect(onCheckedChange.mock.calls[0]?.[0]).toEqual([0]);
});

test('TV-13: выключение дерева посреди переноса отменяет перенос', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();
	const view = (disabled: boolean) => (
		<TreeView data={tree} getKey={getKey} getChildren={getChildren} getText={getText} draggable disabled={disabled} onDrop={onDrop}/>
	);
	const { rerender } = await render(view(false));

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await expect.poll(() => itemByKey(3).getAttribute('data-drop-position')).toBe('inside');
	await rerender(view(true));
	await frames();
	expect(root().hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
	expect(root().hasAttribute('data-dragging')).toBe(false);
});

test('TV-13: запрет canDrop после наведения проверяется при отпускании', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();
	const view = (allowed: boolean) => (
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			canDrop={() => allowed}
			onDrop={onDrop}
		/>
	);
	const { rerender } = await render(view(true));

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await expect.poll(() => itemByKey(3).getAttribute('data-drop-position')).toBe('inside');
	await rerender(view(false));
	await frames();
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).not.toHaveBeenCalled();
});

test('TV-13: после новых data onDrop получает свежий объект цели', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();
	const view = (data: readonly Node[]) => (
		<TreeView data={data} getKey={getKey} getChildren={getChildren} getText={getText} draggable onDrop={onDrop}/>
	);
	const { rerender } = await render(view(tree));

	startDrag(itemByKey(2));
	const point = moveTo(itemByKey(3), 'inside');

	await expect.poll(() => itemByKey(3).getAttribute('data-drop-position')).toBe('inside');
	const fresh = makeTree();

	await rerender(view(fresh));
	await frames();
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onDrop).toHaveBeenCalledTimes(1);
	expect(onDrop.mock.calls[0]?.[0].target).toBe(findNode(fresh, 3));
	expect(onDrop.mock.calls[0]?.[0].node).toBe(findNode(fresh, 2));
});

test('TV-6: выбранный узел со значением 0 в свёрнутой ветке не сбрасывается', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(
		<TreeView
			data={[10]}
			getKey={(value) => value}
			getChildren={(value) => (value === 10 ? [0] : undefined)}
			getText={(value) => `Число ${String(value)}`}
			defaultSelectedKey={0}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);

	await frames();
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
	await clickAt(toggleOf(10));
	await expect.poll(() => selectedKeys()).toEqual(['0']);
});

test('TV-9: вложенный узел со значением 0 отмечается с checkChildren', async () => {
	const onCheckedChange = vi.fn();

	await render(
		<TreeView
			data={[10]}
			getKey={(value) => value}
			getChildren={(value) => (value === 10 ? [0, 1] : undefined)}
			getText={(value) => `Число ${String(value)}`}
			defaultExpandedKeys={[10]}
			checkboxes
			checkChildren
			onCheckedChange={onCheckedChange}
		/>
	);

	await clickAt(checkboxOf(0));
	await expect.poll(() => onCheckedChange.mock.calls.length).toBe(1);
	expect(onCheckedChange.mock.calls[0]?.[0]).toEqual([0]);
});

const finger = { pointerType: 'touch' };

test('TV-11: свайп пальцем прокручивает дерево, а удержание берёт узел', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			onDrop={onDrop}
		/>
	);

	const start = centerOf(itemByKey(2));
	const touchMove = () => {
		const event = new Event('touchmove', { bubbles: true, cancelable: true });

		itemByKey(2).dispatchEvent(event);

		return event.defaultPrevented;
	};

	pointer('pointerdown', itemByKey(2), start.clientX, start.clientY, finger);
	pointer('pointermove', document, start.clientX, start.clientY + 20, finger);
	expect(touchMove()).toBe(false);
	await wait(400);
	expect(root().hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, start.clientX, start.clientY + 20, finger);

	pointer('pointerdown', itemByKey(2), start.clientX, start.clientY, finger);
	pointer('pointermove', document, start.clientX + 5, start.clientY, finger);
	await frames();
	expect(root().hasAttribute('data-dragging')).toBe(false);
	await expect.poll(() => root().hasAttribute('data-dragging'), { timeout: 2000 }).toBe(true);
	expect(touchMove()).toBe(true);
	const point = pointAt(itemByKey(3), 'inside');

	pointer('pointermove', document, point.clientX, point.clientY, finger);
	pointer('pointerup', document, point.clientX, point.clientY, finger);
	await frames();
	expect(onDrop).toHaveBeenCalledOnce();
	expect(onDrop.mock.lastCall?.[0]).toMatchObject({ position: 'inside' });
});

test('TV-11: после прокрутки колесом узел встаёт туда, где стоит указатель, и сам остаётся в разметке', async () => {
	const onDrop = vi.fn<(event: TreeDropEvent<Node>) => void>();

	await render(
		<TreeView
			data={bigTree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			defaultExpandedKeys={bigRootKeys}
			height={300}
			onDrop={onDrop}
		/>
	);
	await expect.poll(() => maybeItemByKey(1) !== null).toBe(true);
	const items = itemElements();
	const source = items[2];
	const target = items[4];

	if (!source || !target) {
		throw new Error('Узлы не найдены');
	}

	const sourceKey = Number(source.dataset.key);

	startDrag(source);
	const point = moveTo(target, 'inside');

	await frames();
	scroller().scrollTop = 3000;
	await frames(5);
	expect(maybeItemByKey(sourceKey)).not.toBeNull();
	const under = document.elementFromPoint(point.clientX, point.clientY)?.closest<HTMLElement>('[data-tree-item]')?.dataset.key;

	expect(under).not.toBe(target.dataset.key);
	expect(itemByKey(Number(under)).hasAttribute('data-drop-position')).toBe(true);
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(String(onDrop.mock.lastCall && getKey(onDrop.mock.lastCall[0].target))).toBe(under);
});

test('TV-12: свёрнутый узел раскрывается, даже если класть в него самого нельзя', async () => {
	await render(
		<TreeView
			data={tree}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			draggable
			canDrop={() => false}
		/>
	);

	startDrag(itemByKey(2));
	moveTo(itemByKey(3), 'inside');
	await expect.poll(() => maybeItemByKey(31) !== null, { timeout: 2000 }).toBe(true);
	await userEvent.keyboard('{Escape}');
	await frames();
});
