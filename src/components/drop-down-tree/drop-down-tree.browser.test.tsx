import '#styles/tokens.css';

import { type ComponentProps, type ReactNode, StrictMode } from 'react';
import { beforeEach, expect, expectTypeOf, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import type { TreeKey } from '../tree-view';

import { DropDownTree } from './index';

interface Place {
	id: number;
	name: string;
	children?: Place[];
}

const makePlaces = (): Place[] => [
	{
		id: 1,
		name: 'Минская область',
		children: [
			{
				id: 11,
				name: 'Минск',
				children: [
					{ id: 111, name: 'Центральный район' },
					{ id: 112, name: 'Заводской район' }
				]
			},
			{ id: 12, name: 'Борисов' }
		]
	},
	{
		id: 2,
		name: 'Брестская область',
		children: [
			{ id: 21, name: 'Брест' },
			{ id: 22, name: 'Пинск' }
		]
	},
	{ id: 3, name: 'Другое' },
	{
		id: 4,
		name: 'Склады',
		children: [
			{ id: 41, name: 'Центральный склад' },
			{ id: 42, name: 'Другое' }
		]
	}
];

const makeBigTree = (): Place[] => Array.from({ length: 100 }, (_, rootIndex) => ({
	id: rootIndex + 1,
	name: `Раздел ${String(rootIndex + 1)}`,
	children: Array.from({ length: 99 }, (_, childIndex) => ({
		id: (rootIndex + 1) * 1000 + childIndex,
		name: `Лист ${String(rootIndex + 1)}.${String(childIndex + 1)}`
	}))
}));

const places = makePlaces();
const bigTree = makeBigTree();
const bigRootKeys = bigTree.map(({ id }) => id);
const lastLeafKey = 100 * 1000 + 98;
const bigFlatKeys = bigTree.flatMap((node) => [
	String(node.id),
	...(node.children ?? []).map(({ id }) => String(id))
]);

const getKey = (node: Place) => node.id;
const getChildren = (node: Place) => node.children;
const getText = (node: Place) => node.name;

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

const findNode = (data: readonly Place[], key: number) => {
	const node = findNodeOrNull(data, key);

	if (!node) {
		throw new Error(`Узел ${String(key)} не найден`);
	}

	return node;
};

const onValueChange = vi.fn<(value: TreeKey | null | TreeKey[], nodes: unknown) => void>();
const onOpenChange = vi.fn();
const onExpandedChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('combobox');
const input = () => field().element() as HTMLInputElement;
const listBox = () => page.getByRole('tree');
const tag = () => document.querySelector<HTMLElement>('[data-summary]');
const summary = () => tag()?.textContent;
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
const toggleSpaceOf = (key: TreeKey) => {
	const element = item(key).querySelector<HTMLElement>('[data-tree-toggle-space]');

	if (!element) {
		throw new Error(`Место стрелки узла ${String(key)} не найдено`);
	}

	return element;
};
const checkOf = (key: TreeKey) => {
	const element = item(key).querySelector<HTMLElement>('[data-tree-check]');

	if (!element) {
		throw new Error(`Флажок узла ${String(key)} не найден`);
	}

	return element;
};
const activeElement = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '');
const activeKey = () => activeElement()?.getAttribute('data-key') ?? null;
const active = () => activeElement()?.querySelector('[data-tree-text]')?.textContent
	?? activeElement()?.textContent ?? null;
const removeButtons = () => page.getByRole('button', { name: /^Убрать/ }).elements().map(({ ariaLabel }) => ariaLabel);
const press = (keys: string) => userEvent.keyboard(keys);
const pause = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});
const isTreeKeys = (value: unknown): value is readonly TreeKey[] => Array.isArray(value);
const normalizeKeys = (keys: unknown) => {
	if (!isTreeKeys(keys)) {
		throw new Error('Ключи не массив');
	}

	return [...keys].map((key) => Number(key)).sort((left, right) => left - right);
};
const inList = (key: TreeKey) => {
	const row = maybeItem(key);

	if (!row) {
		return false;
	}

	const rowRect = row.getBoundingClientRect();
	const areaRect = (listBox().element() as HTMLElement).getBoundingClientRect();

	return rowRect.top >= areaRect.top - 2 && rowRect.bottom <= areaRect.bottom + 2;
};
const visibleToggle = () => {
	const bounds = (listBox().element() as HTMLElement).getBoundingClientRect();

	for (const row of treeItems()) {
		const toggle = row.querySelector<HTMLElement>('[data-tree-toggle]');

		if (!toggle) {
			continue;
		}

		const rect = row.getBoundingClientRect();

		if (rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1) {
			return toggle;
		}
	}

	return null;
};
const findVisibleToggle = async () => {
	const area = listBox().element() as HTMLElement;
	const start = Math.max(0, area.scrollHeight / 2 - 400);

	for (let step = 0; step < 150; step++) {
		area.scrollTop = start + step * 40;
		await pause(16);
		const target = visibleToggle();

		if (target) {
			return target;
		}
	}

	throw new Error('Видимая стрелка не найдена');
};

type Props = Partial<ComponentProps<typeof DropDownTree<Place>>>;

const form = (children: ReactNode) => (
	<StrictMode>
		<form
			style={{ inlineSize: 240 }}
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			{children}
			<input aria-label='Дальше' style={{ marginBlockStart: 400 }}/>
			<button type='submit'>Сохранить</button>
		</form>
	</StrictMode>
);

const example = (props: Props = {}) => form(
	<DropDownTree<Place>
		aria-label='Регион'
		data={places}
		getKey={getKey}
		getChildren={getChildren}
		getText={getText}
		onValueChange={onValueChange}
		onOpenChange={onOpenChange}
		onExpandedChange={onExpandedChange}
		{...props}
	/>
);

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await page.viewport(1000, 800);
});

test('DR-1: видны только корни, стрелка у узла с детьми, у листа её место, отступ растёт с уровнем', async () => {
	await render(example());
	await field().click();
	await expect.element(listBox()).toBeVisible();
	expect(itemKeys()).toEqual(['1', '2', '3', '4']);
	expect(item(1).querySelector('[data-tree-toggle]')).not.toBeNull();
	expect(item(1).querySelector('[data-tree-toggle-space]')).toBeNull();
	expect(item(3).querySelector('[data-tree-toggle]')).toBeNull();
	expect(item(3).querySelector('[data-tree-toggle-space]')).not.toBeNull();
	expect(toggleSpaceOf(3)).not.toBeNull();
	expect(Math.abs(textLeft(3) - textLeft(1))).toBeLessThanOrEqual(1);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(textLeft(11)).toBeGreaterThan(textLeft(1));
});

test('DR-1: renderItem рисует свою разметку в списке', async () => {
	await render(example({
		renderItem: (node: Place) => <span data-own={node.id}>{`Своё: ${node.name}`}</span>
	}));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	expect(item(1).querySelector('[data-own="1"]')).not.toBeNull();
	expect(item(1).textContent).toContain('Своё: Минская область');
	expect(item(3).querySelector('[data-own="3"]')).not.toBeNull();
	expect(item(3).textContent).toContain('Своё: Другое');
});

test('DR-1: большое дерево рисует меньше 100 строк, прокрутка доходит до последнего листа', async () => {
	await render(example({ data: bigTree, defaultExpandedKeys: bigRootKeys }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1)), { timeout: 3000 }).toBe(true);
	expect(treeItems().length).toBeLessThan(100);
	await expect.poll(() => {
		const area = listBox().element() as HTMLElement;

		area.scrollTop = area.scrollHeight;

		return inList(lastLeafKey);
	}, { timeout: 3000 }).toBe(true);
	expect(textOf(lastLeafKey).textContent).toBe('Лист 100.99');
});

test('DR-2: стрелка раскрывает и сворачивает, выбор не меняется, фокус в поле', async () => {
	await render(example());
	await field().click();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(maybeItem(12)).not.toBeNull();
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveFocus();

	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(false);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
});

test.each(['верхнего', 'нижнего'] as const)('DR-2: клик по стрелке у %s края строки раскрывает узел, а не выбирает его', async (edge) => {
	await render(example());
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);

	const row = item(1).getBoundingClientRect();
	const toggle = toggleOf(1).getBoundingClientRect();

	await userEvent.click(item(1), {
		position: {
			x: toggle.left + toggle.width / 2 - row.left,
			y: edge === 'верхнего' ? 1 : row.height - 1
		}
	});
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(listBox()).toBeVisible();
});

test('DR-2: раскрытие помнится после закрытия по Esc и нового открытия', async () => {
	await render(example());
	await field().click();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	await press('{Escape}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await field().click();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
});

test('DR-2: раскрытый потомок остаётся раскрытым после сворачивания и раскрытия родителя', async () => {
	await render(example());
	await field().click();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	await userEvent.click(toggleOf(11));
	await expect.poll(() => Boolean(maybeItem(111))).toBe(true);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(false);
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(111))).toBe(true);
	expect(item(11).getAttribute('aria-expanded')).toBe('true');
});

test('DR-2: новые data с теми же ключами не сбрасывают раскрытие', async () => {
	const view = (data: readonly Place[]) => example({ data });
	const screen = await render(view(makePlaces()));

	await field().click();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	await screen.rerender(view(makePlaces()));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
});

test('DR-2: expandedKeys у страницы: клик зовёт onExpandedChange, без ответа вид не меняется', async () => {
	const screen = await render(example({ expandedKeys: [], onExpandedChange }));

	await field().click();
	await userEvent.click(toggleOf(1));
	expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith([1]);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
	expect(maybeItem(11)).toBeNull();
	await expect.element(listBox()).toBeVisible();

	await screen.rerender(example({ expandedKeys: [1], onExpandedChange }));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
});

test('DR-2: defaultExpandedKeys раскрывает узлы сразу', async () => {
	await render(example({ defaultExpandedKeys: [1] }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(maybeItem(12)).not.toBeNull();
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
});

test('DR-2: клик по стрелке в прокрученном большом дереве не меняет scrollTop', async () => {
	await render(example({ data: bigTree, defaultExpandedKeys: bigRootKeys }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1)), { timeout: 3000 }).toBe(true);
	const target = await findVisibleToggle();
	const row = target.closest<HTMLElement>('[role="treeitem"]');
	const key = row?.getAttribute('data-key');

	if (!key) {
		throw new Error('Строка со стрелкой не найдена');
	}

	const area = listBox().element() as HTMLElement;
	const before = area.scrollTop;

	await userEvent.click(target);
	await expect.poll(() => item(key).getAttribute('aria-expanded')).toBe('false');
	await pause(50);
	expect((listBox().element() as HTMLElement).scrollTop).toBe(before);
});

test('DR-2: клик по стрелке выше выбранного узла не меняет scrollTop', async () => {
	await render(example({
		data: bigTree,
		defaultExpandedKeys: bigRootKeys,
		defaultValue: 10000
	}));
	await field().click();
	await expect.poll(() => inList(10000), { timeout: 3000 }).toBe(true);
	await expect.poll(() => inList(10), { timeout: 3000 }).toBe(true);
	await pause(50);
	const before = (listBox().element() as HTMLElement).scrollTop;

	await userEvent.click(toggleOf(10));
	await expect.poll(() => item(10).getAttribute('aria-expanded')).toBe('false');
	await pause(50);
	expect((listBox().element() as HTMLElement).scrollTop).toBe(before);
});

test.each([{ disabled: true }, { readOnly: true }])('DR-2: поле не открывает список: %o', async (props) => {
	await render(example(props));
	input().click();
	await press('{ArrowDown}');
	await expect.element(listBox()).not.toBeInTheDocument();
	expect(onOpenChange).not.toHaveBeenCalled();
});

test('DR-3: при открытии раскрыты предки выбранного, активен выбранный и он виден', async () => {
	await render(example({ value: 112 }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(112)), { timeout: 2000 }).toBe(true);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(item(11).getAttribute('aria-expanded')).toBe('true');
	await expect.poll(activeKey).toBe('112');
	expect(active()).toBe('Заводской район');
	expect(inList(112)).toBe(true);
});

test('DR-3: с multiple раскрыты предки нескольких выбранных, активен первый выбранный', async () => {
	await render(example({ multiple: true, value: [22, 41] }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(22)), { timeout: 2000 }).toBe(true);
	expect(item(2).getAttribute('aria-expanded')).toBe('true');
	expect(item(4).getAttribute('aria-expanded')).toBe('true');
	expect(maybeItem(41)).not.toBeNull();
	await expect.poll(activeKey).toBe('22');
	expect(active()).toBe('Пинск');
});

test('DR-3: с checkChildren все дети отмечены, родитель отмечен целиком и не раскрывается', async () => {
	await render(example({ multiple: true, checkChildren: true, value: [11, 12] }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	expect(item(1).getAttribute('aria-checked')).toBe('true');
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
	expect(maybeItem(11)).toBeNull();
	expect(maybeItem(12)).toBeNull();
	await expect.poll(activeKey).toBe('1');
});

test('DR-3: большое дерево открывается на последнем выбранном ребёнке и показывает его', async () => {
	await render(example({ data: bigTree, value: lastLeafKey }));
	await field().click();
	await expect.poll(() => inList(lastLeafKey), { timeout: 3000 }).toBe(true);
	expect(activeKey()).toBe(String(lastLeafKey));
	expect(textOf(lastLeafKey).textContent).toBe('Лист 100.99');
});

test('DR-3: с multiple список открыт на первом выбранном сверху, а не на первом отмеченном', async () => {
	await render(example({ multiple: true, value: [41, 22] }));
	await field().click();
	await expect.poll(activeKey, { timeout: 2000 }).toBe('22');
});

test('DR-3: узлы пришли в открытый список: предки выбранного раскрыты, он отмечен и виден', async () => {
	const screen = await render(example({ value: lastLeafKey, data: [], loading: true }));

	await field().click();
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await screen.rerender(example({ value: lastLeafKey, data: bigTree }));
	await expect.poll(() => inList(lastLeafKey), { timeout: 3000 }).toBe(true);
	expect(activeKey()).toBe(String(lastLeafKey));
});

test('DR-3: с multiple узлы пришли в открытый список: отмечен первый выбранный сверху', async () => {
	const screen = await render(example({ multiple: true, value: [41, 22], data: [], loading: true }));

	await field().click();
	// первая «Загрузка…» в самом поле
	await expect.element(page.getByText('Загрузка…').nth(1)).toBeVisible();
	await screen.rerender(example({ multiple: true, value: [41, 22] }));
	await expect.poll(activeKey, { timeout: 2000 }).toBe('22');
	expect(item(2).getAttribute('aria-expanded')).toBe('true');
	expect(item(4).getAttribute('aria-expanded')).toBe('true');
});

test('DR-12: названия узла нет: «Загрузка…», потом поле пустое, ключ не виден', async () => {
	const screen = await render(example({ value: 22, data: [], loading: true }));
	const input = () => field().element() as HTMLInputElement;
	const summary = () => document.querySelector('[data-summary]')?.textContent;

	expect([input().value, input().placeholder]).toEqual(['', 'Загрузка…']);
	await screen.rerender(example({ value: 22, data: [] }));
	expect([input().value, input().placeholder]).toEqual(['', 'Введите данные']);
	await screen.rerender(example({ multiple: true, value: [22, 41], data: [], loading: true }));
	expect(summary()).toBe('Загрузка…');
	await screen.rerender(example({ multiple: true, value: [22, 41], data: [] }));
	expect(summary()).toBeUndefined();
	await screen.rerender(example({ multiple: true, value: [21, 777] }));
	expect(summary()).toBe('Брест');
});

test('DR-12: узла в дереве нет: в счёте выбранных его тоже нет', async () => {
	await render(example({ multiple: true, value: [3, 21, 22, 41, 777] }));
	expect(document.querySelector('[data-summary]')?.textContent).toBe('4 из 12');
});

test('DR-3: страница сменила значение в открытом списке: новый узел на виду и отмечен', async () => {
	const screen = await render(example({ value: 112 }));

	await field().click();
	await expect.poll(activeKey, { timeout: 2000 }).toBe('112');
	await screen.rerender(example({ value: 22 }));
	await expect.poll(activeKey, { timeout: 2000 }).toBe('22');
	expect(item(2).getAttribute('aria-expanded')).toBe('true');
});

test('DR-3: свёрнутая человеком ветка с выбранным остаётся свёрнутой при новой отметке и новых data', async () => {
	const screen = await render(example({ multiple: true, defaultValue: [22] }));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(22)), { timeout: 2000 }).toBe(true);
	await userEvent.click(toggleOf(2));
	await expect.poll(() => maybeItem(22)).toBeNull();
	await userEvent.click(textOf(3));
	await expect.poll(() => item(3).getAttribute('aria-checked')).toBe('true');
	expect(item(2).getAttribute('aria-expanded')).toBe('false');
	await screen.rerender(example({ multiple: true, defaultValue: [22], data: [], loading: true }));
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await screen.rerender(example({ multiple: true, defaultValue: [22], data: makePlaces() }));
	await expect.poll(() => Boolean(maybeItem(2))).toBe(true);
	expect(item(2).getAttribute('aria-expanded')).toBe('false');
});

test('DR-3: свёрнутая ветка с выбранным при новом открытии снова раскрыта', async () => {
	await render(example({ value: 22 }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(22)), { timeout: 2000 }).toBe(true);
	await userEvent.click(toggleOf(2));
	await expect.poll(() => maybeItem(22)).toBeNull();
	await press('{Escape}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await field().click();
	await expect.poll(activeKey, { timeout: 2000 }).toBe('22');
});

test('DR-3: при загрузке прежние узлы не раскрываются, раскрывается путь в новых', async () => {
	const moved: Place[] = [{ id: 5, name: 'Новый округ', children: [{ id: 112, name: 'Заводской район' }] }];
	const screen = await render(example({ value: 112, loading: true }));

	await field().click();
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	expect(onExpandedChange).not.toHaveBeenCalled();
	await screen.rerender(example({ value: 112, data: moved }));
	await expect.poll(activeKey, { timeout: 2000 }).toBe('112');
	expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith([5]);
});

test('DR-3: узлы пришли в пустой список без loading: отмечен первый выбранный сверху', async () => {
	const screen = await render(example({ multiple: true, value: [41, 22], data: [] }));

	await field().click();
	await expect.element(page.getByText('Нет данных')).toBeVisible();
	await screen.rerender(example({ multiple: true, value: [41, 22] }));
	await expect.poll(activeKey, { timeout: 2000 }).toBe('22');
});

test('DR-3: выбранный узел пришёл позже остальных: он на виду и отмечен', async () => {
	const screen = await render(example({ value: 112, data: places.slice(1) }));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(2))).toBe(true);
	await screen.rerender(example({ value: 112 }));
	await expect.poll(activeKey, { timeout: 2000 }).toBe('112');
});

test('DR-4: клик по узлу с детьми выбирает его, закрывает список и показывает название в поле', async () => {
	const data = makePlaces();
	const node1 = findNode(data, 1);

	await render(example({ data }));
	await field().click();
	await userEvent.click(textOf(1));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(1, node1);
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('Минская область');
	await expect.element(field()).toHaveFocus();
});

test('DR-4: клик по листу выбирает лист', async () => {
	const data = makePlaces();
	const node3 = findNode(data, 3);

	await render(example({ data }));
	await field().click();
	await userEvent.click(textOf(3));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, node3);
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('Другое');
});

test('DR-4: Enter выбирает активный узел', async () => {
	const data = makePlaces();
	const node2 = findNode(data, 2);

	await render(example({ data, defaultValue: 3 }));
	await field().click();
	await expect.poll(activeKey).toBe('3');
	await press('{ArrowUp}');
	await expect.poll(activeKey).toBe('2');
	await press('{Enter}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, node2);
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('Брестская область');
	expect(onSubmit).not.toHaveBeenCalled();
});

test('DR-4: Enter при открытом списке форму не отправляет', async () => {
	await render(example());
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await press('{Enter}');
	expect(onSubmit).not.toHaveBeenCalled();
});

test('DR-4: стёртый текст сбрасывает значение в null', async () => {
	await render(example({ defaultValue: 1 }));
	await field().click();
	await press('{ControlOrMeta>}a{/ControlOrMeta}{Backspace}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, null);
	await expect.element(field()).toHaveValue('');
});

test('DR-4: повторный выбор того же узла события не даёт', async () => {
	await render(example({ defaultValue: 1 }));
	await field().click();
	await userEvent.click(textOf(1));
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('DR-4: значение от страницы без ответа не меняется', async () => {
	const data = makePlaces();
	const node2 = findNode(data, 2);

	await render(example({ data, value: 1 }));
	await field().click();
	await userEvent.click(textOf(2));
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, node2);
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('Минская область');
});

test('DR-4: типы значения без multiple', async () => {
	await render(
		<DropDownTree
			aria-label='Регион'
			data={places}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			onValueChange={(value, node) => {
				expectTypeOf(value).toEqualTypeOf<TreeKey | null>();
				expectTypeOf(node).toEqualTypeOf<Place | null>();
			}}
		/>
	);
});

test('DR-5: клик по тексту и флажку отмечает узлы в порядке выбора, список и фокус остаются', async () => {
	const data = makePlaces();
	const node1 = findNode(data, 1);
	const node2 = findNode(data, 2);

	await render(example({ multiple: true, data }));
	await field().click();
	await userEvent.click(textOf(1));
	expect(onValueChange).toHaveBeenLastCalledWith([1], [node1]);
	expect(item(1).getAttribute('aria-checked')).toBe('true');
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveFocus();

	await userEvent.click(checkOf(2));
	expect(onValueChange).toHaveBeenLastCalledWith([1, 2], [node1, node2]);
	expect(item(2).getAttribute('aria-checked')).toBe('true');
	await expect.element(listBox()).toBeVisible();

	await userEvent.click(checkOf(1));
	expect(onValueChange).toHaveBeenLastCalledWith([2], [node2]);
	expect(item(1).getAttribute('aria-checked')).toBe('false');
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
	expect(onValueChange).toHaveBeenCalledTimes(3);
});

test('DR-5: Enter переключает отмеченный узел', async () => {
	const data = makePlaces();
	const node21 = findNode(data, 21);
	const node22 = findNode(data, 22);

	await render(example({ multiple: true, data, defaultValue: [21] }));
	await field().click();
	await expect.poll(activeKey).toBe('21');
	await press('{ArrowDown}');
	await expect.poll(activeKey).toBe('22');
	await press('{Enter}');
	expect(onValueChange).toHaveBeenLastCalledWith([21, 22], [node21, node22]);
	await press('{Enter}');
	expect(onValueChange).toHaveBeenLastCalledWith([21], [node21]);
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveFocus();
});

test('DR-5: после отметки во время поиска набранное и список остаются', async () => {
	const data = makePlaces();
	const node111 = findNode(data, 111);

	await render(example({ multiple: true, data }));
	await field().fill('район');
	await expect.poll(() => Boolean(maybeItem(111))).toBe(true);
	await userEvent.click(textOf(111));
	expect(onValueChange).toHaveBeenLastCalledWith([111], [node111]);
	await expect.element(field()).toHaveValue('район');
	await expect.element(listBox()).toBeVisible();
	expect(item(111).getAttribute('aria-checked')).toBe('true');
});

test('DR-5: два быстрых клика по разным узлам сохраняют оба ключа', async () => {
	const data = makePlaces();
	const node1 = findNode(data, 1);
	const node2 = findNode(data, 2);

	await render(example({ multiple: true, data, defaultValue: [] }));
	await field().click();
	textOf(1).click();
	textOf(2).click();
	await expect.poll(() => onValueChange.mock.lastCall).toEqual([[1, 2], [node1, node2]]);
	expect(onValueChange).toHaveBeenCalledTimes(2);
});

test('DR-5: типы значения с multiple', async () => {
	await render(
		<DropDownTree
			multiple
			aria-label='Регион'
			data={places}
			getKey={getKey}
			getChildren={getChildren}
			getText={getText}
			onValueChange={(value, nodes) => {
				expectTypeOf(value).toEqualTypeOf<TreeKey[]>();
				expectTypeOf(nodes).toEqualTypeOf<Place[]>();
			}}
		/>
	);
});

test('DR-5: первая отметка в прокрученном списке не меняет scrollTop', async () => {
	await render(example({ multiple: true, data: bigTree }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);

	const area = listBox().element() as HTMLElement;

	area.scrollTop = 600;
	await expect.poll(() => inList(40)).toBe(true);
	await userEvent.click(textOf(40));
	await expect.poll(() => item(40).getAttribute('aria-checked')).toBe('true');
	await pause(100);
	expect(area.scrollTop).toBe(600);
});

test('DR-6: без checkChildren отметка родителя не отмечает детей', async () => {
	const data = makePlaces();
	const node1 = findNode(data, 1);

	await render(example({ multiple: true, data, defaultExpandedKeys: [1] }));
	await field().click();
	await userEvent.click(checkOf(1));
	expect(onValueChange).toHaveBeenLastCalledWith([1], [node1]);
	expect(item(1).getAttribute('aria-checked')).toBe('true');
	expect(item(11).getAttribute('aria-checked')).toBe('false');
	expect(item(12).getAttribute('aria-checked')).toBe('false');
});

test('DR-7: checkChildren отмечает ветку, снятие листа меняет родителей, ветка одним названием', async () => {
	await render(example({ multiple: true, checkChildren: true, defaultExpandedKeys: [1, 11] }));
	await field().click();
	await userEvent.click(checkOf(1));
	expect(normalizeKeys(onValueChange.mock.lastCall?.[0])).toEqual([1, 11, 12, 111, 112]);
	expect(item(1).getAttribute('aria-checked')).toBe('true');
	expect(item(11).getAttribute('aria-checked')).toBe('true');
	expect(summary()).toBe('Минская область');

	await userEvent.click(checkOf(12));
	expect(item(1).getAttribute('aria-checked')).toBe('mixed');
	expect(item(11).getAttribute('aria-checked')).toBe('true');
	expect(summary()).toBe('Минск');
	expect(normalizeKeys(onValueChange.mock.lastCall?.[0])).toEqual([11, 111, 112]);
});

test('DR-7: полностью отмеченные дети делают узел отмеченным по значению страницы', async () => {
	await render(example({ multiple: true, checkChildren: true, value: [21, 22] }));
	expect(summary()).toBe('Брестская область');
	await field().click();
	await expect.poll(() => Boolean(maybeItem(2))).toBe(true);
	expect(item(2).getAttribute('aria-checked')).toBe('true');
	expect(item(2).getAttribute('aria-expanded')).toBe('false');
	await userEvent.click(toggleOf(2));
	await expect.poll(() => Boolean(maybeItem(21))).toBe(true);
	expect(item(21).getAttribute('aria-checked')).toBe('true');
	expect(item(22).getAttribute('aria-checked')).toBe('true');
});

test('DR-7: отметка одного ребёнка делает предков промежуточными', async () => {
	await render(example({ multiple: true, checkChildren: true, defaultExpandedKeys: [1, 11] }));
	await field().click();
	await userEvent.click(checkOf(111));
	expect(item(1).getAttribute('aria-checked')).toBe('mixed');
	expect(item(11).getAttribute('aria-checked')).toBe('mixed');
	expect(item(111).getAttribute('aria-checked')).toBe('true');
});

test('DR-8: поиск показывает найденное с предками и отмечает первый найденный, а не предка', async () => {
	await render(example({ onExpandedChange }));
	await field().fill('район');
	await expect.poll(itemKeys).toEqual(['1', '11', '111', '112']);
	await expect.poll(active).toBe('Центральный район');
	expect(activeKey()).toBe('111');
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(item(11).getAttribute('aria-expanded')).toBe('true');
	expect(onExpandedChange).not.toHaveBeenCalled();
});

test('DR-8: стёртый поиск с multiple возвращает свёрнутые корни', async () => {
	await render(example({ multiple: true, onExpandedChange }));
	await field().fill('район');
	await expect.poll(() => Boolean(maybeItem(111))).toBe(true);
	await field().fill('');
	await expect.poll(itemKeys).toEqual(['1', '2', '3', '4']);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
	expect(onExpandedChange).not.toHaveBeenCalled();
	await expect.element(listBox()).toBeVisible();
});

test('DR-8: открыли набором: предки выбранного под поиском не раскрываются', async () => {
	await render(example({ multiple: true, value: [111] }));
	await field().fill('пинск');
	await expect.poll(() => Boolean(maybeItem(22))).toBe(true);
	expect(onExpandedChange).not.toHaveBeenCalled();
});

test('DR-8: без multiple поиск сбрасывается после Esc и открытия', async () => {
	await render(example());
	await field().fill('район');
	await expect.poll(() => Boolean(maybeItem(111))).toBe(true);
	await press('{Escape}');
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveValue('');
	await field().click();
	await expect.poll(itemKeys).toEqual(['1', '2', '3', '4']);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
});

test('DR-8: найденный узел с детьми без совпадающих детей свёрнут и раскрывается стрелкой', async () => {
	await render(example({ onExpandedChange }));
	await field().fill('минск');
	await expect.poll(itemKeys).toEqual(['1', '11']);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(item(11).getAttribute('aria-expanded')).toBe('false');
	await userEvent.click(toggleOf(11));
	await expect.poll(itemKeys).toEqual(['1', '11', '111', '112']);
	expect(item(11).getAttribute('aria-expanded')).toBe('true');
	expect(onExpandedChange).not.toHaveBeenCalled();
	await expect.element(field()).toHaveValue('минск');
});

test('DR-8: поиск не зависит от регистра', async () => {
	await render(example());
	await field().fill('БОРИС');
	await expect.poll(itemKeys).toEqual(['1', '12']);
	await expect.poll(active).toBe('Борисов');
	expect(activeKey()).toBe('12');
});

test('DR-8: ничего не нашлось: Нет данных, Enter ничего не делает', async () => {
	await render(example({ defaultValue: 3 }));
	await field().fill('ббб');
	await expect.element(page.getByText('Нет данных')).toBeVisible();
	expect(itemKeys()).toEqual([]);
	await press('{Enter}');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onSubmit).not.toHaveBeenCalled();
	await expect.element(field()).toHaveValue('ббб');
});

test('DR-9: с multiple стрелки раскрывают, переходят по детям и сворачивают, не меняя отметку', async () => {
	await render(example({ multiple: true }));
	await field().click();
	await press('{ArrowDown}');
	await expect.poll(activeKey).toBe('1');
	await press('{ArrowRight}');
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(activeKey()).toBe('1');
	await press('{ArrowRight}');
	await expect.poll(activeKey).toBe('11');
	await press('{ArrowLeft}');
	await expect.poll(activeKey).toBe('1');
	await press('{ArrowLeft}');
	await expect.poll(() => Boolean(maybeItem(11))).toBe(false);
	expect(item(1).getAttribute('aria-expanded')).toBe('false');
	expect(activeKey()).toBe('1');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DR-9: стрелка вниз пропускает детей свёрнутых узлов', async () => {
	await render(example({ multiple: true }));
	await field().click();
	await press('{ArrowDown}');
	await expect.poll(activeKey).toBe('1');
	await press('{ArrowDown}');
	await expect.poll(activeKey).toBe('2');
	expect(itemKeys()).toEqual(['1', '2', '3', '4']);
});

test('DR-9: при набранном тексте стрелки двигают курсор и не меняют список', async () => {
	await render(example({ multiple: true }));
	await field().fill('район');
	await expect.poll(active).toBe('Центральный район');
	const keys = itemKeys();
	const beforeActive = active();
	const start = input().selectionStart ?? 0;
	const left = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true });

	expect(input().dispatchEvent(left)).toBe(true);
	expect(itemKeys()).toEqual(keys);
	expect(active()).toBe(beforeActive);

	await press('{ArrowLeft}');
	expect(input().selectionStart).toBe(start - 1);
	expect(itemKeys()).toEqual(keys);
	expect(active()).toBe(beforeActive);

	await press('{ArrowRight}');
	expect(input().selectionStart).toBe(start);
	expect(itemKeys()).toEqual(keys);
	expect(active()).toBe(beforeActive);
});

test('DR-9: без multiple стрелка вправо раскрывает активный узел с выбранным значением', async () => {
	await render(example({ defaultValue: 1 }));
	await field().click();
	await expect.poll(activeKey).toBe('1');
	await press('{ArrowRight}');
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(maybeItem(12)).not.toBeNull();
});

test('DR-9: PageDown переводит отметку на экран вниз', async () => {
	await render(example({ multiple: true, data: bigTree, defaultExpandedKeys: bigRootKeys }));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(1)), { timeout: 3000 }).toBe(true);
	await press('{ArrowDown}');
	await expect.poll(activeKey).toBe('1');
	await press('{PageDown}');
	await expect.poll(activeKey).not.toBe('1');
	const key = activeKey() ?? '';
	const index = bigFlatKeys.indexOf(key);

	expect(index).toBeGreaterThan(1);
	await expect.poll(() => inList(key)).toBe(true);
});

test('DR-10: набрано название целиком, Tab выбирает его', async () => {
	const data = makePlaces();
	const node22 = findNode(data, 22);

	await render(example({ data }));
	await field().fill('пинск');
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(22, node22);
	await expect.element(field()).toHaveValue('Пинск');
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('DR-10: у названия несколько узлов, Tab ничего не выбирает и возвращает прежнее', async () => {
	await render(example({ defaultValue: 21 }));
	await field().fill('другое');
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(field()).toHaveValue('Брест');
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('DR-10: при загрузке набранное целиком прежний узел не выбирает', async () => {
	await render(example({ defaultValue: 21, loading: true }));
	await field().fill('пинск');
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(field()).toHaveValue('Брест');
});

test('DR-10: дошли стрелками, Tab выбирает активный узел', async () => {
	const data = makePlaces();
	const node2 = findNode(data, 2);

	await render(example({ data }));
	await field().click();
	await press('{ArrowDown}{ArrowDown}');
	await expect.poll(activeKey).toBe('2');
	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2, node2);
	await expect.element(field()).toHaveValue('Брестская область');
	await expect.element(listBox()).not.toBeInTheDocument();
});

test('DR-11: выбранное одной строкой: названия через запятую, число из всех узлов и maxVisible', async () => {
	const screen = await render(example({ multiple: true, value: [1, 3] }));

	expect(summary()).toBe('Минская область, Другое');
	await screen.rerender(example({ multiple: true, value: [1, 2, 3, 4] }));
	expect(summary()).toBe('4 из 12');
	await screen.rerender(example({ multiple: true, value: [1, 2], maxVisible: 1 }));
	expect(summary()).toBe('2 из 12');
});

test('DR-11: узлы ещё не загружены: сколько всего, неизвестно', async () => {
	const screen = await render(example({ multiple: true, value: [1, 2, 3, 4], data: [], loading: true }));

	expect(summary()).toBe('Выбрано: 4');
	await screen.rerender(example({ multiple: true, value: [1, 2, 3, 4] }));
	expect(summary()).toBe('4 из 12');
});

test('DR-11: ничего не выбрано: placeholder', async () => {
	await render(example({ multiple: true }));
	await expect.element(field()).toHaveAttribute('placeholder', 'Нет выбранных');
});

test('DR-11: плашки снимают узел кнопкой и список не открывают', async () => {
	const data = makePlaces();
	const node3 = findNode(data, 3);

	await render(example({ multiple: true, display: 'chips', data, defaultValue: [1, 3] }));
	expect(removeButtons()).toEqual(['Убрать: Минская область', 'Убрать: Другое']);
	await page.getByRole('button', { name: 'Убрать: Минская область' }).click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([3], [node3]);
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
	expect(removeButtons()).toEqual(['Убрать: Другое']);
});

test('DR-11: плашка полностью отмеченной ветки одна, крестик снимает ветку целиком', async () => {
	await render(example({
		multiple: true,
		checkChildren: true,
		display: 'chips',
		defaultValue: [1, 11, 12, 111, 112]
	}));
	expect(removeButtons()).toEqual(['Убрать: Минская область']);
	await page.getByRole('button', { name: 'Убрать: Минская область' }).click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([], []);
	await expect.element(listBox()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
});

test.each(['line', 'chips'] as const)('DR-11: Backspace в пустом поиске снимает всё: %s', async (display) => {
	await render(example({ multiple: true, display, defaultValue: [1, 2] }));
	await field().click();
	await press('{Backspace}');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([], []);
	await expect.element(listBox()).toBeVisible();
});

test('DR-12: ключ не из data не виден, с selectedItem видно название', async () => {
	const unknown: Place = { id: 777, name: 'Старый город' };
	const screen = await render(example({ value: 777 }));

	await expect.element(field()).toHaveValue('');
	await screen.rerender(example({ value: 777, selectedItem: unknown }));
	await expect.element(field()).toHaveValue('Старый город');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DR-12: с multiple неизвестные ключи остаются, названия из selectedItems, выбор добавляет ключ', async () => {
	const data = makePlaces();
	const unknown: Place = { id: 777, name: 'Старый город' };

	await render(example({
		multiple: true,
		data,
		value: [777, 21],
		selectedItems: [unknown]
	}));
	expect(summary()).toBe('Старый город, Брест');
	await field().click();
	await expect.poll(() => Boolean(maybeItem(22))).toBe(true);
	await userEvent.click(textOf(22));
	expect(onValueChange).toHaveBeenCalledTimes(1);
	expect(onValueChange.mock.lastCall?.[0]).toEqual([777, 21, 22]);
});

test('DR-13: загрузка вместо узлов сохраняет выбранное и не вызывает onValueChange', async () => {
	const screen = await render(example({ defaultValue: 1 }));

	await field().click();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await screen.rerender(example({ defaultValue: 1, data: [], loading: true }));
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await expect.element(field()).toHaveValue('Минская область');
	await screen.rerender(example({ defaultValue: 1, data: makePlaces() }));
	await expect.element(page.getByText('Загрузка…')).not.toBeInTheDocument();
	await expect.poll(() => Boolean(maybeItem(1))).toBe(true);
	await expect.element(field()).toHaveValue('Минская область');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('DR-13: узлы перечитываются: отмеченная ветка в поле остаётся одним названием', async () => {
	const screen = await render(example({ multiple: true, checkChildren: true, value: [21, 22] }));

	expect(summary()).toBe('Брестская область');
	await screen.rerender(example({ multiple: true, checkChildren: true, value: [21, 22], data: [], loading: true }));
	expect(summary()).toBe('Брестская область');
	await field().click();
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await screen.rerender(example({ multiple: true, checkChildren: true, value: [21, 22], data: [] }));
	expect(summary()).toBe('Брест, Пинск');
	await expect.element(page.getByText('Нет данных')).toBeVisible();
});

test('DR-13: без узлов и загрузки: Нет данных', async () => {
	await render(example({ data: [] }));
	await field().click();
	await expect.element(page.getByText('Нет данных')).toBeVisible();
});

test('DR-13: раскрытые до загрузки узлы остаются раскрытыми', async () => {
	const screen = await render(example({ data: makePlaces() }));

	await field().click();
	await userEvent.click(toggleOf(1));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	await screen.rerender(example({ data: [], loading: true }));
	await expect.element(page.getByText('Загрузка…')).toBeVisible();
	await screen.rerender(example({ data: makePlaces() }));
	await expect.poll(() => Boolean(maybeItem(11))).toBe(true);
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
});

test('DR-14: дерево слышит уровень, место среди соседей, раскрытие и активную строку', async () => {
	await render(example({ value: 112 }));
	await field().click();
	await expect.element(listBox()).toBeVisible();
	await expect.element(field()).toHaveAttribute('aria-haspopup', 'tree');
	expect(listBox().element().getAttribute('role')).toBe('tree');
	expect(item(1).getAttribute('role')).toBe('treeitem');
	expect(item(1).getAttribute('aria-level')).toBe('1');
	expect(item(11).getAttribute('aria-level')).toBe('2');
	expect(item(111).getAttribute('aria-level')).toBe('3');
	expect(item(112).getAttribute('aria-level')).toBe('3');
	expect(item(1).getAttribute('aria-setsize')).toBe('4');
	expect(item(1).getAttribute('aria-posinset')).toBe('1');
	expect(item(3).getAttribute('aria-setsize')).toBe('4');
	expect(item(3).getAttribute('aria-posinset')).toBe('3');
	expect(item(11).getAttribute('aria-setsize')).toBe('2');
	expect(item(11).getAttribute('aria-posinset')).toBe('1');
	expect(item(12).getAttribute('aria-setsize')).toBe('2');
	expect(item(12).getAttribute('aria-posinset')).toBe('2');
	expect(item(111).getAttribute('aria-setsize')).toBe('2');
	expect(item(111).getAttribute('aria-posinset')).toBe('1');
	expect(item(112).getAttribute('aria-setsize')).toBe('2');
	expect(item(112).getAttribute('aria-posinset')).toBe('2');
	expect(item(1).getAttribute('aria-expanded')).toBe('true');
	expect(item(11).getAttribute('aria-expanded')).toBe('true');
	expect(item(2).getAttribute('aria-expanded')).toBe('false');
	expect(item(3).hasAttribute('aria-expanded')).toBe(false);
	expect(item(111).hasAttribute('aria-expanded')).toBe(false);
	await expect.poll(activeKey).toBe('112');
	expect(input().getAttribute('aria-activedescendant')).toBe(item(112).id);
});

test('DR-14: с multiple список помечен как множественный выбор', async () => {
	await render(example({ multiple: true }));
	await field().click();
	await expect.element(listBox()).toHaveAttribute('aria-multiselectable', 'true');
});

test('DR-14: поле с ошибкой подсвечено', async () => {
	const screen = await render(example({ invalid: true }));

	expect(input().closest('[data-invalid]')).not.toBeNull();
	await screen.unmount();
	await render(
		<Field.Root error='Не заполнено'>
			<Field.Label>Регион</Field.Label>
			<Field.Control>
				<DropDownTree
					data={places}
					getKey={getKey}
					getChildren={getChildren}
					getText={getText}
				/>
			</Field.Control>
		</Field.Root>
	);
	const control = page.getByRole('combobox', { name: 'Регион' });

	await expect.element(control).toBeVisible();
	expect(input().closest('[data-invalid]')).not.toBeNull();
});

test('DR-5: у отмеченного флажка видна галочка, у промежуточного чёрточка', async () => {
	await render(example({
		multiple: true,
		checkChildren: true,
		value: [111],
		defaultExpandedKeys: [1, 11]
	}));
	await field().click();
	await expect.poll(() => Boolean(maybeItem(111))).toBe(true);

	const markWidth = (key: TreeKey) => Number.parseFloat(getComputedStyle(checkOf(key), '::before').width);

	expect(markWidth(111)).toBeGreaterThan(10);
	expect(markWidth(11)).toBeGreaterThan(10);
	expect(getComputedStyle(checkOf(111), '::before').maskImage).toContain('svg');
	expect(getComputedStyle(checkOf(11), '::before').clipPath).toContain('inset');
	expect(getComputedStyle(checkOf(12), '::before').content).toBe('none');
});

test.each(['classic', 'probe'] as const)('DR-1: на глубоких уровнях узкого списка тексту остаётся место, тема %s', async (theme) => {
	applyTheme(theme);

	const deepKeys = Array.from({ length: 12 }, (_, index) => index + 1);
	const deepTree = deepKeys.reduceRight<Place[]>((children, id) => [{ id, name: 'Очень длинное название', children }], []);

	for (const multiple of [false, true]) {
		const screen = await render(example({ data: deepTree, multiple, defaultValue: multiple ? [12] : 12 } as Props));

		await field().click();
		await expect.poll(() => Boolean(maybeItem(12))).toBe(true);

		const fontSize = Number.parseFloat(getComputedStyle(textOf(12)).fontSize);

		expect(textOf(12).getBoundingClientRect().width).toBeGreaterThanOrEqual(fontSize * 4 - 1);
		await screen.unmount();
	}
});
