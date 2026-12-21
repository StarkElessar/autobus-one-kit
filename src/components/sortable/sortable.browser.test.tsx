import '#styles/tokens.css';

import { type ReactNode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Checkbox } from '#components/checkbox';
import { applyTheme } from '#storybook/themes';

import {
	Sortable,
	type SortableItemState,
	type SortableKey,
	type SortableMoveEvent,
	type SortableReorderEvent
} from '.';

interface Item {
	id: number;
	name: string;
}

const getItemKey = (item: Item) => item.id;

const items: Item[] = [
	{ id: 1, name: 'Первый' },
	{ id: 2, name: 'Второй' },
	{ id: 3, name: 'Третий' },
	{ id: 4, name: 'Четвёртый' }
];

const threeItems = items.slice(0, 3);
const manyItems: Item[] = Array.from({ length: 20 }, (_, index) => ({
	id: index + 1,
	name: `Элемент ${String(index + 1)}`
}));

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

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const wait = (ms: number) => new Promise<void>((resolve) => {
	setTimeout(resolve, ms);
});

const deferred = () => {
	let settle: (value: void) => void = () => undefined;
	let fail: (reason?: unknown) => void = () => undefined;
	const promise = new Promise<void>((resolve, reject) => {
		settle = resolve;
		fail = reject;
	});

	return {
		promise,
		resolve: () => {
			settle(undefined);
		},
		reject: (reason?: unknown) => {
			fail(reason);
		}
	};
};

const centerOf = (element: Element) => {
	const rect = element.getBoundingClientRect();

	return {
		clientX: rect.left + rect.width / 2,
		clientY: rect.top + rect.height / 2
	};
};

const edgePointOf = (element: Element, place: 'before' | 'after') => {
	const rect = element.getBoundingClientRect();

	return {
		clientX: rect.left + rect.width / 2,
		clientY: place === 'before' ? rect.top + rect.height * 0.25 : rect.top + rect.height * 0.75
	};
};

const startDrag = (fromElement: Element, pointerType = 'mouse') => {
	const start = centerOf(fromElement);

	pointer('pointerdown', fromElement, start.clientX, start.clientY, { pointerType });
	pointer('pointermove', document, start.clientX + 10, start.clientY, { pointerType });

	return start;
};

const moveTo = (toElement: Element, place: 'before' | 'after') => {
	const point = edgePointOf(toElement, place);

	pointer('pointermove', document, point.clientX, point.clientY);

	return point;
};

const dragTo = (fromElement: Element, toElement: Element, place: 'before' | 'after') => {
	startDrag(fromElement);
	const point = moveTo(toElement, place);

	pointer('pointerup', document, point.clientX, point.clientY);

	return point;
};

const root = (container: ParentNode = document) => {
	const element = container.querySelector('[role="list"]');

	if (!(element instanceof HTMLElement)) {
		throw new Error('Список не найден');
	}

	return element;
};

const rootByTestId = (id: string) => {
	const element = page.getByTestId(id).element();

	if (!(element instanceof HTMLElement)) {
		throw new Error('Корень списка не найден');
	}

	return element;
};

const itemElements = (container: ParentNode = document) =>
	[...container.querySelectorAll<HTMLElement>('[data-sortable-item]')];

const names = (container: ParentNode = document) =>
	itemElements(container).map((element) => element.textContent.trim());

const itemByName = (name: string, container: ParentNode = document) => {
	const element = itemElements(container).find((candidate) => candidate.textContent.includes(name));

	if (!element) {
		throw new Error(`Элемент ${name} не найден`);
	}

	return element;
};

const textOf = (element: HTMLElement) => {
	const span = element.querySelector('span:not([data-sortable-handle])');

	if (!(span instanceof HTMLElement)) {
		throw new Error('Текст элемента не найден');
	}

	return span;
};

const handleOf = (element: HTMLElement) => {
	const handle = element.querySelector<HTMLElement>('[data-sortable-handle]');

	if (!handle) {
		throw new Error('Ручка не найдена');
	}

	return handle;
};

const handleByName = (name: string, container: ParentNode = document) => handleOf(itemByName(name, container));

const inputOf = (name: string, container: ParentNode = document) => {
	const input = itemByName(name, container).querySelector('input');

	if (!(input instanceof HTMLInputElement)) {
		throw new Error('Поле не найдено');
	}

	return input;
};

const ghost = () => document.querySelector<HTMLElement>('[data-sortable-ghost]');

const renderContent = (item: Item, { handle }: SortableItemState) => (
	<div>
		{handle}
		<span>{item.name}</span>
	</div>
);

const renderInputItem = (item: Item) => (
	<div>
		<input aria-label={`Поле ${item.name}`}/>
		<span>{item.name}</span>
	</div>
);

const renderHandleInputItem = (item: Item, { handle }: SortableItemState) => (
	<div>
		{handle}
		<input aria-label={`Поле ${item.name}`}/>
		<span>{item.name}</span>
	</div>
);

interface ControlledProps {
	initial?: readonly Item[] | undefined;
	handle?: boolean | undefined;
	disabled?: boolean | undefined;
	isItemDisabled?: ((item: Item) => boolean) | undefined;
	onReorder?: ((next: Item[], event: SortableReorderEvent<Item>) => void) | undefined;
	itemRender?: ((item: Item, state: SortableItemState) => ReactNode) | undefined;
}

function Controlled({
	initial = items,
	handle,
	disabled,
	isItemDisabled,
	onReorder,
	itemRender
}: ControlledProps) {
	const [list, setList] = useState<readonly Item[]>(initial);

	return (
		<Sortable
			items={list}
			getKey={getItemKey}
			handle={handle}
			disabled={disabled}
			isItemDisabled={isItemDisabled}
			onReorder={(next: Item[], event: SortableReorderEvent<Item>) => {
				onReorder?.(next, event);
				setList(next);
			}}
			renderItem={itemRender ?? renderContent}
		/>
	);
}

interface BoardLists {
	a: readonly Item[];
	b: readonly Item[];
}

const defaultBoardLists: BoardLists = {
	a: items.slice(0, 2),
	b: items.slice(2, 3)
};

interface BoardProps {
	initial?: BoardLists | undefined;
	handle?: boolean | undefined;
	sortWithin?: boolean | undefined;
	disabled?: boolean | undefined;
	canDropB?: ((item: Item, from: SortableKey) => boolean) | undefined;
	onMoveA?: ((event: SortableMoveEvent<Item>) => void) | undefined;
	onMoveB?: ((event: SortableMoveEvent<Item>) => void) | undefined;
	onReorderA?: ((next: Item[], event: SortableReorderEvent<Item>) => void) | undefined;
	onReorderB?: ((next: Item[], event: SortableReorderEvent<Item>) => void) | undefined;
}

const isBoardKey = (key: SortableKey): key is 'a' | 'b' => key === 'a' || key === 'b';

const updateBoard = (lists: BoardLists, event: SortableMoveEvent<Item>): BoardLists => {
	if (!isBoardKey(event.from) || !isBoardKey(event.to)) {
		return lists;
	}

	const from = [...lists[event.from]];
	const to = [...lists[event.to]];
	const index = from.findIndex((item) => item.id === event.key);

	if (index < 0) {
		return lists;
	}

	const [moved] = from.splice(index, 1);

	if (!moved) {
		return lists;
	}

	to.splice(event.index, 0, moved);
	const next: BoardLists = { a: lists.a, b: lists.b };

	next[event.from] = from;
	next[event.to] = to;

	return next;
};

function Board({
	initial = defaultBoardLists,
	handle,
	sortWithin,
	disabled,
	canDropB,
	onMoveA,
	onMoveB,
	onReorderA,
	onReorderB
}: BoardProps) {
	const [lists, setLists] = useState<BoardLists>(initial);

	const applyMove = (event: SortableMoveEvent<Item>, handler?: (value: SortableMoveEvent<Item>) => void) => {
		handler?.(event);
		setLists((previous) => updateBoard(previous, event));
	};

	const applyReorder = (list: 'a' | 'b', next: Item[], event: SortableReorderEvent<Item>) => {
		if (list === 'a') {
			onReorderA?.(next, event);
			setLists((previous) => ({ ...previous, a: next }));
		}
		else {
			onReorderB?.(next, event);
			setLists((previous) => ({ ...previous, b: next }));
		}
	};

	return (
		<div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 200, minHeight: 60 }}
				group='board'
				listId='a'
				items={lists.a}
				getKey={getItemKey}
				handle={handle}
				sortWithin={sortWithin}
				disabled={disabled}
				onMove={(event: SortableMoveEvent<Item>) => {
					applyMove(event, onMoveA);
				}}
				onReorder={(next: Item[], event: SortableReorderEvent<Item>) => {
					applyReorder('a', next, event);
				}}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 200, minHeight: 60 }}
				group='board'
				listId='b'
				items={lists.b}
				getKey={getItemKey}
				handle={handle}
				sortWithin={sortWithin}
				disabled={disabled}
				canDrop={canDropB}
				onMove={(event: SortableMoveEvent<Item>) => {
					applyMove(event, onMoveB);
				}}
				onReorder={(next: Item[], event: SortableReorderEvent<Item>) => {
					applyReorder('b', next, event);
				}}
				renderItem={renderContent}
			/>
		</div>
	);
}

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('SO-1: перетаскивание первого после третьего отдаёт новый массив и событие', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(<Controlled initial={threeItems} onReorder={onReorder}/>);
	dragTo(itemByName('Первый'), itemByName('Третий'), 'after');
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	const [next, event] = onReorder.mock.lastCall ?? [];

	expect(next?.map(({ name }) => name)).toEqual(['Второй', 'Третий', 'Первый']);
	expect(event).toMatchObject({ item: items[0], key: 1, oldIndex: 0, newIndex: 2 });
	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
});

test('SO-1: без обновления items страницей порядок на экране остаётся прежним', async () => {
	const onReorder = vi.fn();

	await render(
		<Sortable items={threeItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);
	dragTo(itemByName('Первый'), itemByName('Третий'), 'after');
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	expect(names()).toEqual(['Первый', 'Второй', 'Третий']);
});

test('SO-2: с ручкой перетаскивание идёт только за ручку', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(<Controlled initial={threeItems} handle onReorder={onReorder}/>);
	startDrag(textOf(itemByName('Первый')));
	moveTo(itemByName('Третий'), 'after');
	await frames();

	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-dragging]')).toBeNull();

	pointer('pointerup', document, centerOf(itemByName('Третий')).clientX, centerOf(itemByName('Третий')).clientY);
	await frames();
	expect(onReorder).not.toHaveBeenCalled();

	startDrag(handleByName('Первый'));
	await frames();
	expect(ghost()).not.toBeNull();
	expect(itemByName('Первый').hasAttribute('data-dragging')).toBe(true);

	const point = moveTo(itemByName('Третий'), 'after');

	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
});

test('SO-2: без ручки поле ввода не начинает перетаскивание, текст начинает', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(<Controlled initial={threeItems} itemRender={renderInputItem} onReorder={onReorder}/>);
	const input = inputOf('Первый');
	const inputStart = centerOf(input);

	pointer('pointerdown', input, inputStart.clientX, inputStart.clientY);
	pointer('pointermove', document, inputStart.clientX + 10, inputStart.clientY);
	moveTo(itemByName('Третий'), 'after');
	await frames();

	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-dragging]')).toBeNull();

	const point = edgePointOf(itemByName('Третий'), 'after');

	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();
	expect(onReorder).not.toHaveBeenCalled();

	startDrag(textOf(itemByName('Первый')));
	await frames();
	expect(ghost()).not.toBeNull();

	const dropPoint = moveTo(itemByName('Третий'), 'after');

	pointer('pointerup', document, dropPoint.clientX, dropPoint.clientY);
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
});

test('SO-3: перетаскивание начинается после сдвига, копия и заглушка появляются', async () => {
	await render(<Controlled initial={threeItems}/>);
	const source = itemByName('Первый');
	const start = centerOf(source);
	const height = source.getBoundingClientRect().height;

	pointer('pointerdown', source, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX + 2, start.clientY);
	await frames();

	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-dragging]')).toBeNull();
	expect(root().querySelector('[data-sortable-placeholder]')).toBeNull();

	pointer('pointermove', document, start.clientX + 10, start.clientY);
	await frames();

	const placeholder = root().querySelector<HTMLElement>('[data-sortable-placeholder]');

	expect(document.body.querySelector('[data-sortable-ghost]')).not.toBeNull();
	expect(itemByName('Первый').hasAttribute('data-dragging')).toBe(true);
	expect(placeholder).not.toBeNull();
	expect(Math.abs((placeholder?.getBoundingClientRect().height ?? 0) - height)).toBeLessThanOrEqual(1);
	expect(placeholder?.getAttribute('role')).not.toBe('listitem');

	await userEvent.keyboard('{Escape}');
	await frames();
});

test('SO-3: клик без сдвига по кнопке внутри элемента вызывает onClick', async () => {
	const onClick = vi.fn();
	const onReorder = vi.fn();

	await render(
		<Sortable
			items={threeItems}
			getKey={getItemKey}
			onReorder={onReorder}
			renderItem={(item: Item) => (
				<div>
					<button type='button' onClick={onClick}>{item.name}</button>
				</div>
			)}
		/>
	);
	const button = itemByName('Первый').querySelector('button');

	if (!(button instanceof HTMLButtonElement)) {
		throw new Error('Кнопка не найдена');
	}

	await userEvent.click(button);
	await frames();

	expect(onClick).toHaveBeenCalledOnce();
	expect(ghost()).toBeNull();
	expect(onReorder).not.toHaveBeenCalled();
});

test('SO-4: Esc во время перетаскивания отменяет его', async () => {
	const onReorder = vi.fn();

	await render(<Controlled initial={threeItems} onReorder={onReorder}/>);
	startDrag(itemByName('Первый'));
	moveTo(itemByName('Третий'), 'after');
	await frames();

	expect(ghost()).not.toBeNull();
	expect(root().querySelector('[data-sortable-placeholder]')).not.toBeNull();

	await userEvent.keyboard('{Escape}');
	await frames();

	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-sortable-placeholder]')).toBeNull();
	expect(onReorder).not.toHaveBeenCalled();
	expect(names()).toEqual(['Первый', 'Второй', 'Третий']);
});

test('SO-4: отпускание далеко за пределами списка отменяет перетаскивание', async () => {
	const onReorder = vi.fn();

	await render(
		<div style={{ position: 'fixed', top: 0, left: 0, width: 300 }}>
			<Controlled initial={threeItems} onReorder={onReorder}/>
		</div>
	);
	startDrag(itemByName('Первый'));
	moveTo(itemByName('Третий'), 'after');
	await frames();

	pointer('pointermove', document, 150, 2000);
	pointer('pointerup', document, 150, 2000);
	await frames();

	expect(onReorder).not.toHaveBeenCalled();
	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-sortable-placeholder]')).toBeNull();
	expect(names()).toEqual(['Первый', 'Второй', 'Третий']);
});

test('SO-4: отпускание на своём месте не вызывает onReorder', async () => {
	const onReorder = vi.fn();

	await render(<Controlled initial={threeItems} onReorder={onReorder}/>);
	const start = startDrag(itemByName('Первый'));

	pointer('pointermove', document, start.clientX, start.clientY);
	pointer('pointerup', document, start.clientX, start.clientY);
	await frames();

	expect(onReorder).not.toHaveBeenCalled();
	expect(names()).toEqual(['Первый', 'Второй', 'Третий']);
});

test('SO-5: у нижнего края прокручиваемого списка идёт автопрокрутка', async () => {
	await render(
		<div data-testid='scroller' style={{ height: 120, overflow: 'auto', width: 300 }}>
			<Sortable
				items={manyItems}
				getKey={getItemKey}
				renderItem={(item: Item) => <div style={{ height: 40 }}>{item.name}</div>}
			/>
		</div>
	);
	const scroller = rootByTestId('scroller');

	expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);

	startDrag(itemByName('Элемент 1', scroller));
	const rect = scroller.getBoundingClientRect();

	pointer('pointermove', document, rect.left + rect.width / 2, rect.bottom - 5);
	await expect.poll(() => scroller.scrollTop, { timeout: 1000 }).toBeGreaterThan(0);
	await userEvent.keyboard('{Escape}');
	await frames();
});

test('SO-6: палец без ручки без удержания не начинает перетаскивание, после удержания начинает', async () => {
	await render(<Controlled initial={threeItems}/>);
	const source = itemByName('Первый');
	const start = centerOf(source);

	pointer('pointerdown', source, start.clientX, start.clientY, { pointerType: 'touch' });
	pointer('pointermove', document, start.clientX + 20, start.clientY, { pointerType: 'touch' });
	await frames();
	expect(ghost()).toBeNull();
	pointer('pointerup', document, start.clientX + 20, start.clientY, { pointerType: 'touch' });
	await frames();

	pointer('pointerdown', source, start.clientX, start.clientY, { pointerType: 'touch' });
	await wait(350);
	// после удержания перетаскивание уже идёт: палец видит, что элемент взят
	expect(ghost()).not.toBeNull();
	pointer('pointermove', document, start.clientX + 20, start.clientY, { pointerType: 'touch' });
	await frames();
	expect(ghost()).not.toBeNull();
	pointer('pointerup', document, start.clientX + 20, start.clientY, { pointerType: 'touch' });
	await frames();
});

test('SO-6: палец за ручку начинает перетаскивание сразу', async () => {
	await render(<Controlled initial={threeItems} handle/>);
	const handle = handleByName('Первый');
	const start = centerOf(handle);

	pointer('pointerdown', handle, start.clientX, start.clientY, { pointerType: 'touch' });
	pointer('pointermove', document, start.clientX + 10, start.clientY, { pointerType: 'touch' });
	await frames();

	expect(ghost()).not.toBeNull();
	pointer('pointerup', document, start.clientX + 10, start.clientY, { pointerType: 'touch' });
	await frames();
});

test('SO-7: с клавиатуры элемент двигается вниз и остаётся в фокусе', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(<Controlled initial={threeItems} onReorder={onReorder}/>);
	const first = itemByName('Первый');

	await userEvent.tab();
	expect(document.activeElement).toBe(first);
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowDown}{ArrowDown}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	const [next, event] = onReorder.mock.lastCall ?? [];

	expect(next?.map(({ name }) => name)).toEqual(['Второй', 'Третий', 'Первый']);
	expect(event).toMatchObject({ oldIndex: 0, newIndex: 2, key: 1 });
	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
	expect(document.activeElement).toBe(first);
});

test('SO-7: Esc после движения с клавиатуры возвращает элемент без onReorder', async () => {
	const onReorder = vi.fn();

	await render(<Controlled initial={threeItems} onReorder={onReorder}/>);
	const first = itemByName('Первый');

	await userEvent.keyboard('{Tab}');
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard('{Escape}');
	await frames();

	expect(onReorder).not.toHaveBeenCalled();
	expect(names()).toEqual(['Первый', 'Второй', 'Третий']);
	expect(first.hasAttribute('data-dragging')).toBe(false);
	expect(document.activeElement).toBe(first);
});

test('SO-7: с ручкой Tab, Enter, стрелки и пробел двигают элемент, фокус остаётся на ручке', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(<Controlled initial={threeItems} handle onReorder={onReorder}/>);
	const firstHandle = handleByName('Первый');

	await userEvent.tab();
	expect(document.activeElement).toBe(firstHandle);
	await userEvent.keyboard('{Enter}');
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.lastCall?.[1]).toMatchObject({ oldIndex: 0, newIndex: 1, key: 1 });
	expect(names()).toEqual(['Второй', 'Первый', 'Третий']);
	expect(document.activeElement).toBe(firstHandle);

	await userEvent.keyboard('{Enter}');
	await frames();
	await userEvent.keyboard('{ArrowUp}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onReorder).toHaveBeenCalledTimes(2);
	expect(onReorder.mock.lastCall?.[1]).toMatchObject({ oldIndex: 1, newIndex: 0, key: 1 });
	expect(names()).toEqual(['Первый', 'Второй', 'Третий']);
	expect(document.activeElement).toBe(firstHandle);
});

test('SO-7: пробел в поле ввода не берёт элемент', async () => {
	const onReorder = vi.fn();

	await render(
		<Controlled initial={threeItems} handle itemRender={renderHandleInputItem} onReorder={onReorder}/>
	);
	const input = inputOf('Первый');

	input.focus();
	await userEvent.keyboard(' ');
	await frames();

	expect(input.value).toBe(' ');
	expect(itemByName('Первый').hasAttribute('data-dragging')).toBe(false);
	expect(onReorder).not.toHaveBeenCalled();
});

test('SO-8: элемент переносится из a в b после первого элемента', async () => {
	const onMoveA = vi.fn<(event: SortableMoveEvent<Item>) => void>();
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => void>();
	const onReorderA = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();
	const onReorderB = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(
		<Board
			initial={{ a: items.slice(0, 2), b: items.slice(2, 3) }}
			onMoveA={onMoveA}
			onMoveB={onMoveB}
			onReorderA={onReorderA}
			onReorderB={onReorderB}
		/>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');

	dragTo(itemByName('Первый', rootA), itemByName('Третий', rootB), 'after');
	await frames();

	expect(onMoveB).toHaveBeenCalledOnce();
	expect(onMoveB.mock.lastCall?.[0]).toMatchObject({
		item: items[0],
		key: 1,
		from: 'a',
		to: 'b',
		index: 1
	});
	expect(onMoveA).not.toHaveBeenCalled();
	expect(onReorderA).not.toHaveBeenCalled();
	expect(onReorderB).not.toHaveBeenCalled();
	expect(names(rootA)).toEqual(['Второй']);
	expect(names(rootB)).toEqual(['Третий', 'Первый']);
});

test('SO-8: пустой список принимает элемент с индексом 0', async () => {
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => void>();
	const onReorderA = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(
		<Board
			initial={{ a: items.slice(0, 1), b: [] }}
			onMoveB={onMoveB}
			onReorderA={onReorderA}
		/>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');

	dragTo(itemByName('Первый', rootA), rootB, 'before');
	await frames();

	expect(onMoveB).toHaveBeenCalledOnce();
	expect(onMoveB.mock.lastCall?.[0]).toMatchObject({ from: 'a', to: 'b', index: 0, key: 1 });
	expect(onReorderA).not.toHaveBeenCalled();
	expect(names(rootB)).toEqual(['Первый']);
});

test('SO-8: canDrop false не даёт заглушке встать в список и отменяет отпускание', async () => {
	const canDropB = vi.fn<(item: Item, from: SortableKey) => boolean>(() => false);
	const onMoveA = vi.fn();
	const onMoveB = vi.fn();
	const onReorderA = vi.fn();
	const onReorderB = vi.fn();

	await render(
		<Board
			initial={{ a: items.slice(0, 2), b: items.slice(2, 3) }}
			canDropB={canDropB}
			onMoveA={onMoveA}
			onMoveB={onMoveB}
			onReorderA={onReorderA}
			onReorderB={onReorderB}
		/>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');
	const source = itemByName('Первый', rootA);
	const target = itemByName('Третий', rootB);
	const start = centerOf(source);

	pointer('pointerdown', source, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX + 10, start.clientY);
	const point = moveTo(target, 'after');

	await frames();
	expect(rootB.querySelector('[data-sortable-placeholder]')).toBeNull();

	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();

	expect(canDropB).toHaveBeenCalledWith(items[0], 'a');
	expect(onMoveA).not.toHaveBeenCalled();
	expect(onMoveB).not.toHaveBeenCalled();
	expect(onReorderA).not.toHaveBeenCalled();
	expect(onReorderB).not.toHaveBeenCalled();
	expect(names(rootA)).toEqual(['Первый', 'Второй']);
	expect(names(rootB)).toEqual(['Третий']);
});

test('SO-8: с клавиатуры пробел, стрелка вправо и пробел переносят элемент в b', async () => {
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => void>();
	const onReorderA = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(
		<Board
			initial={{ a: items.slice(0, 2), b: items.slice(2, 3) }}
			onMoveB={onMoveB}
			onReorderA={onReorderA}
		/>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');
	const source = itemByName('Первый', rootA);

	source.focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveB).toHaveBeenCalledOnce();
	expect(onMoveB.mock.lastCall?.[0]).toMatchObject({ from: 'a', to: 'b', index: 0, key: 1 });
	expect(onReorderA).not.toHaveBeenCalled();
	expect(names(rootB)).toContain('Первый');
});

test('SO-9: sortWithin false не меняет порядок внутри списка и не двигает заглушку', async () => {
	const onMoveA = vi.fn();
	const onMoveB = vi.fn();
	const onReorderA = vi.fn();

	await render(
		<Board
			initial={{ a: items.slice(0, 3), b: items.slice(3, 4) }}
			sortWithin={false}
			onMoveA={onMoveA}
			onMoveB={onMoveB}
			onReorderA={onReorderA}
		/>
	);
	const rootA = rootByTestId('list-a');
	const source = itemByName('Первый', rootA);
	const sourceRect = source.getBoundingClientRect();

	startDrag(source);
	await frames();
	const point = moveTo(itemByName('Третий', rootA), 'after');

	await frames();
	const placeholder = rootA.querySelector<HTMLElement>('[data-sortable-placeholder]');

	expect(placeholder).not.toBeNull();
	expect(Math.abs((placeholder?.getBoundingClientRect().top ?? 0) - sourceRect.top)).toBeLessThanOrEqual(1);

	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();

	expect(onReorderA).not.toHaveBeenCalled();
	expect(onMoveA).not.toHaveBeenCalled();
	expect(onMoveB).not.toHaveBeenCalled();
	expect(names(rootA)).toEqual(['Первый', 'Второй', 'Третий']);
});

test('SO-9: при sortWithin false перенос в другой список работает', async () => {
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => void>();
	const onReorderA = vi.fn();

	await render(
		<Board
			initial={{ a: items.slice(0, 3), b: items.slice(3, 4) }}
			sortWithin={false}
			onMoveB={onMoveB}
			onReorderA={onReorderA}
		/>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');

	dragTo(itemByName('Первый', rootA), itemByName('Четвёртый', rootB), 'after');
	await frames();

	expect(onMoveB).toHaveBeenCalledOnce();
	expect(onMoveB.mock.lastCall?.[0]).toMatchObject({ from: 'a', to: 'b', index: 1, key: 1 });
	expect(onReorderA).not.toHaveBeenCalled();
	expect(names(rootA)).toEqual(['Второй', 'Третий']);
	expect(names(rootB)).toEqual(['Четвёртый', 'Первый']);
});

test('SO-10: до ответа onReorder порядок новый, корень занят, повторная тяга не начинается', async () => {
	const pending = deferred();
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => Promise<unknown>>(
		() => pending.promise
	);

	await render(
		<Sortable items={threeItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);
	dragTo(itemByName('Первый'), itemByName('Третий'), 'after');
	await frames();

	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
	expect(root().hasAttribute('data-busy')).toBe(true);
	expect(ghost()).toBeNull();

	startDrag(itemByName('Второй'));
	await frames();

	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-dragging]')).toBeNull();
	expect(onReorder).toHaveBeenCalledOnce();
	pointer('pointerup', document, 100, 100);

	pending.resolve();
	await frames();
});

test('SO-10: отклонённый onReorder снимает занятость и возвращает прежний порядок', async () => {
	const pending = deferred();
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => Promise<unknown>>(
		() => pending.promise
	);

	await render(
		<Sortable items={threeItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);
	dragTo(itemByName('Первый'), itemByName('Третий'), 'after');
	await frames();

	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
	expect(root().hasAttribute('data-busy')).toBe(true);

	pending.reject(new Error('Сбой'));
	await frames();
	await expect.poll(() => root().hasAttribute('data-busy'), { timeout: 1000 }).toBe(false);

	expect(names()).toEqual(['Первый', 'Второй', 'Третий']);
	expect(ghost()).toBeNull();
});

test('SO-10: разрешённый onReorder после обновления items оставляет новый порядок без занятости', async () => {
	const pending = deferred();
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => Promise<unknown>>(
		() => pending.promise
	);
	const screen = await render(
		<Sortable items={threeItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);

	dragTo(itemByName('Первый'), itemByName('Третий'), 'after');
	await frames();

	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
	expect(root().hasAttribute('data-busy')).toBe(true);

	const reordered = threeItems.slice(1).concat(threeItems.slice(0, 1));

	await screen.rerender(
		<Sortable items={reordered} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);
	await frames();
	pending.resolve();
	await frames();
	await expect.poll(() => root().hasAttribute('data-busy'), { timeout: 1000 }).toBe(false);

	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
});

test('SO-11: при перестановке поле ввода сохраняет текст и остаётся тем же DOM-узлом', async () => {
	const onReorder = vi.fn();

	await render(<Controlled initial={threeItems} itemRender={renderInputItem} onReorder={onReorder}/>);
	const secondInput = inputOf('Второй');

	await userEvent.click(secondInput);
	await userEvent.keyboard('абв');
	expect(secondInput.value).toBe('абв');

	dragTo(itemByName('Второй'), itemByName('Первый'), 'before');
	await frames();

	const movedInput = inputOf('Второй');

	expect(movedInput).toBe(secondInput);
	expect(movedInput.value).toBe('абв');
	expect(names()).toEqual(['Второй', 'Первый', 'Третий']);
});

test('SO-11: с клавиатуры фокус после постановки остаётся на том же элементе', async () => {
	await render(<Controlled initial={threeItems} itemRender={renderInputItem}/>);
	const second = itemByName('Второй');

	second.focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowUp}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(names()).toEqual(['Второй', 'Первый', 'Третий']);
	expect(itemByName('Второй')).toBe(second);
	expect(document.activeElement).toBe(second);
});

test('SO-12: недоступный элемент нельзя взять мышью и пробелом, вокруг него ставят другие', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();

	await render(
		<Controlled
			initial={threeItems}
			isItemDisabled={(item) => item.id === 2}
			onReorder={onReorder}
		/>
	);
	const second = itemByName('Второй');

	expect(second.hasAttribute('data-disabled')).toBe(true);
	expect(second.tabIndex).toBe(-1);

	const start = centerOf(second);

	pointer('pointerdown', second, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX + 10, start.clientY);
	await frames();

	expect(ghost()).toBeNull();
	expect(second.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, start.clientX + 10, start.clientY);
	await frames();

	second.focus();
	await userEvent.keyboard(' ');
	await frames();

	expect(second.hasAttribute('data-dragging')).toBe(false);
	expect(onReorder).not.toHaveBeenCalled();

	dragTo(itemByName('Первый'), second, 'after');
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	expect(onReorder.mock.lastCall?.[1]).toMatchObject({ oldIndex: 0, newIndex: 1, key: 1 });
	expect(names()).toEqual(['Второй', 'Первый', 'Третий']);
});

test('SO-12: disabled списка не даёт тянуть и показывает data-disabled на корне', async () => {
	const onReorder = vi.fn();

	await render(<Controlled initial={threeItems} disabled onReorder={onReorder}/>);
	const first = itemByName('Первый');

	expect(root().hasAttribute('data-disabled')).toBe(true);

	startDrag(first);
	await frames();

	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-dragging]')).toBeNull();
	pointer('pointerup', document, 100, 100);
	await frames();

	first.focus();
	await userEvent.keyboard(' ');
	await frames();

	expect(first.hasAttribute('data-dragging')).toBe(false);
	expect(onReorder).not.toHaveBeenCalled();
});

test('SO-12: внутри fieldset disabled тяга и пробел не работают', async () => {
	const onReorder = vi.fn();

	await render(
		<fieldset disabled style={{ border: 0, padding: 0, margin: 0 }}>
			<Sortable items={threeItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
		</fieldset>
	);
	const first = itemByName('Первый');

	startDrag(first);
	await frames();

	expect(ghost()).toBeNull();
	pointer('pointerup', document, 100, 100);
	await frames();

	first.focus();
	await userEvent.keyboard(' ');
	await frames();

	expect(first.hasAttribute('data-dragging')).toBe(false);
	expect(onReorder).not.toHaveBeenCalled();
});

test('SO-9: при sortWithin false с клавиатуры в чужом списке место выбирается стрелками', async () => {
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => void>();

	await render(
		<Board
			initial={{ a: items.slice(0, 2), b: items.slice(2, 4) }}
			sortWithin={false}
			onMoveB={onMoveB}
		/>
	);
	const source = itemByName('Первый', rootByTestId('list-a'));

	source.focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveB.mock.lastCall?.[0]).toMatchObject({ from: 'a', to: 'b', index: 2 });
});

test('SO-9: при sortWithin false возврат с клавиатуры в свой список ставит элемент на прежнее место', async () => {
	const onReorderA = vi.fn();
	const onMoveB = vi.fn();

	await render(
		<Board
			initial={{ a: items.slice(0, 2), b: items.slice(2, 4) }}
			sortWithin={false}
			onReorderA={onReorderA}
			onMoveB={onMoveB}
		/>
	);
	const rootA = rootByTestId('list-a');
	const source = itemByName('Первый', rootA);

	source.focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard('{ArrowLeft}');
	await frames();

	expect(names(rootA)).toEqual(['Первый', 'Второй']);
	await userEvent.keyboard(' ');
	await frames();
	expect(onReorderA).not.toHaveBeenCalled();
	expect(onMoveB).not.toHaveBeenCalled();
});

test('SO-2: без ручки тяга с кнопки внутри элемента не начинается', async () => {
	await render(
		<Controlled
			initial={threeItems}
			itemRender={(item: Item) => (
				<div>
					<button type='button'>Удалить</button>
					<span>{item.name}</span>
				</div>
			)}
		/>
	);

	startDrag(page.getByRole('button', { name: 'Удалить' }).first().element());
	await frames();

	expect(ghost()).toBeNull();
});

test('SO-7: без ручки пробел в поле внутри элемента не берёт элемент', async () => {
	const onReorder = vi.fn();

	await render(<Controlled initial={threeItems} itemRender={renderInputItem} onReorder={onReorder}/>);
	const input = inputOf('Первый');

	input.focus();
	await userEvent.keyboard(' {ArrowDown} ');
	await frames();

	expect(input.value).toBe('  ');
	expect(itemByName('Первый').hasAttribute('data-dragging')).toBe(false);
	expect(onReorder).not.toHaveBeenCalled();
});

test('SO-8: с клавиатуры стрелка пропускает список, который не принимает элемент', async () => {
	const onMoveC = vi.fn();

	await render(
		<div style={{ display: 'flex', gap: 16 }}>
			{(['a', 'b', 'c'] as const).map((id) => (
				<Sortable
					key={id}
					data-testid={`list-${id}`}
					style={{ width: 150 }}
					group='three'
					listId={id}
					items={id === 'a' ? threeItems : []}
					getKey={getItemKey}
					canDrop={() => id !== 'b'}
					onMove={id === 'c' ? onMoveC : undefined}
					renderItem={renderContent}
				/>
			))}
		</div>
	);

	itemByName('Первый').focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveC.mock.lastCall?.[0]).toMatchObject({ from: 'a', to: 'c', index: 0 });
});

test('SO-8: пустой список без заданной высоты принимает элемент', async () => {
	await render(<Board initial={{ a: threeItems, b: [] }}/>);
	const rootB = rootByTestId('list-b');

	rootB.style.minHeight = '';

	expect(rootB.getBoundingClientRect().height).toBeGreaterThan(20);
});

test('SO-10: пока перенос в другой список не подтверждён, элемент есть только в принявшем списке', async () => {
	const gate = deferred();

	await render(
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='wait'
				listId='a'
				items={threeItems}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='wait'
				listId='b'
				items={items.slice(3, 4)}
				getKey={getItemKey}
				onMove={() => gate.promise}
				renderItem={renderContent}
			/>
		</div>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');

	dragTo(itemByName('Первый', rootA), itemByName('Четвёртый', rootB), 'after');
	await frames();

	expect(names(rootA)).toEqual(['Второй', 'Третий']);
	expect(names(rootB)).toEqual(['Четвёртый', 'Первый']);
	expect(rootA.hasAttribute('data-busy')).toBe(true);

	gate.reject(new Error('нет'));
	await frames();

	expect(names(rootA)).toEqual(['Первый', 'Второй', 'Третий']);
	expect(names(rootB)).toEqual(['Четвёртый']);
});

test('SO-6: без ручки элемент не выделяет текст и не открывает меню при удержании, с ручкой поля внутри остаются обычными', async () => {
	const screen = await render(<Controlled initial={threeItems}/>);

	expect(getComputedStyle(itemByName('Первый')).userSelect).toBe('none');
	await screen.rerender(<Controlled initial={threeItems} handle itemRender={renderHandleInputItem}/>);

	expect(getComputedStyle(itemByName('Первый')).userSelect).not.toBe('none');
	expect(getComputedStyle(handleByName('Первый')).userSelect).toBe('none');
});

test('SO-6: после удержания пальцем прокрутка страницы гасится', async () => {
	await render(<Controlled initial={threeItems}/>);
	const source = itemByName('Первый');
	const start = centerOf(source);

	pointer('pointerdown', source, start.clientX, start.clientY, { pointerType: 'touch' });
	await wait(350);
	const move = new TouchEvent('touchmove', { bubbles: true, cancelable: true });

	source.dispatchEvent(move);

	expect(move.defaultPrevented).toBe(true);
	pointer('pointerup', document, start.clientX, start.clientY, { pointerType: 'touch' });
	await frames();
});

test('SO-3: клик, которым закончилось перетаскивание, не доходит до элемента', async () => {
	const onClick = vi.fn();

	await render(
		<Controlled
			initial={threeItems}
			itemRender={(item: Item) => (
				<div onClick={onClick}><span>{item.name}</span></div>
			)}
		/>
	);
	const source = itemByName('Первый');
	const point = dragTo(source, itemByName('Третий'), 'after');

	textOf(itemByName('Первый')).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: point.clientX, clientY: point.clientY }));

	expect(onClick).not.toHaveBeenCalled();
});

test('SO-3: начало перетаскивания снимает выделение текста', async () => {
	await render(<Controlled initial={threeItems} handle/>);
	const selection = window.getSelection();

	selection?.selectAllChildren(textOf(itemByName('Второй')));
	expect(selection?.toString()).toBe('Второй');
	startDrag(handleByName('Первый'));
	await frames();

	expect(selection?.toString()).toBe('');
	pointer('pointerup', document, 0, 2000);
	await frames();
});

test('SO-3: копия под указателем с тем же шрифтом, что элемент в списке', async () => {
	await render(
		<div style={{ fontFamily: 'monospace', fontSize: 19 }}>
			<Controlled initial={threeItems}/>
		</div>
	);
	const source = itemByName('Первый');
	const sourceFont = getComputedStyle(source);

	startDrag(source);
	await frames();
	const copy = ghost();

	expect(copy).not.toBeNull();
	expect(getComputedStyle(copy ?? document.body).fontFamily).toBe(sourceFont.fontFamily);
	expect(getComputedStyle(copy ?? document.body).fontSize).toBe('19px');
	pointer('pointerup', document, 0, 2000);
	await frames();
});

test('SO-1: клавиатурная перестановка строит порядок по актуальным items', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();
	const screen = await render(
		<Sortable items={threeItems.slice(0, 2)} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);
	const first = itemByName('Первый');

	first.focus();
	await userEvent.keyboard(' ');
	await frames();
	await screen.rerender(
		<Sortable items={threeItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	const [next, event] = onReorder.mock.lastCall ?? [];

	expect(next?.map(({ name }) => name)).toEqual(['Второй', 'Первый', 'Третий']);
	expect(event).toMatchObject({ item: items[0], key: 1, oldIndex: 0, newIndex: 1 });
});

test('SO-1: перестановка указателем берёт актуальные items', async () => {
	const onReorder = vi.fn<(next: Item[], event: SortableReorderEvent<Item>) => void>();
	const screen = await render(
		<Sortable items={threeItems.slice(0, 2)} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);

	startDrag(itemByName('Первый'));
	await frames();
	await screen.rerender(
		<Sortable items={threeItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
	);
	await frames();
	const point = moveTo(itemByName('Третий'), 'after');

	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	const [next, event] = onReorder.mock.lastCall ?? [];

	expect(next?.map(({ name }) => name)).toEqual(['Второй', 'Третий', 'Первый']);
	expect(event).toMatchObject({ item: items[0], key: 1, oldIndex: 0, newIndex: 2 });
});

test('SO-1: пропавший из items элемент отменяет перенос без обработчиков', async () => {
	const onReorder = vi.fn();
	const onMove = vi.fn();
	const screen = await render(
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='gone'
				listId='a'
				items={threeItems.slice(0, 2)}
				getKey={getItemKey}
				onReorder={onReorder}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='gone'
				listId='b'
				items={items.slice(2, 3)}
				getKey={getItemKey}
				onMove={onMove}
				renderItem={renderContent}
			/>
		</div>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');

	startDrag(itemByName('Первый', rootA));
	await frames();
	await screen.rerender(
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='gone'
				listId='a'
				items={threeItems.slice(1, 2)}
				getKey={getItemKey}
				onReorder={onReorder}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='gone'
				listId='b'
				items={items.slice(2, 3)}
				getKey={getItemKey}
				onMove={onMove}
				renderItem={renderContent}
			/>
		</div>
	);
	await frames();
	const point = moveTo(itemByName('Третий', rootB), 'after');

	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();

	expect(onReorder).not.toHaveBeenCalled();
	expect(onMove).not.toHaveBeenCalled();
});

test('SO-10: занятый список не принимает новый перенос мышью и клавиатурой', async () => {
	const gate = deferred();
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => Promise<unknown>>(() => gate.promise);

	await render(
		<div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
			<Sortable
				data-testid='list-c'
				style={{ width: 150 }}
				group='busy'
				listId='c'
				items={items.slice(1, 2)}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='busy'
				listId='b'
				items={items.slice(3, 4)}
				getKey={getItemKey}
				onMove={onMoveB}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='busy'
				listId='a'
				items={items.slice(0, 1)}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
		</div>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');
	const rootC = rootByTestId('list-c');

	dragTo(itemByName('Первый', rootA), itemByName('Четвёртый', rootB), 'after');
	await frames();

	expect(onMoveB).toHaveBeenCalledOnce();
	expect(rootB.hasAttribute('data-busy')).toBe(true);
	expect(names(rootB)).toEqual(['Четвёртый', 'Первый']);

	startDrag(itemByName('Второй', rootC));
	await frames();
	const rectB = rootB.getBoundingClientRect();

	pointer('pointermove', document, rectB.left + rectB.width / 2, rectB.bottom - 5);
	await frames();

	expect(rootB.querySelector('[data-sortable-placeholder]')).toBeNull();
	pointer('pointerup', document, rectB.left + rectB.width / 2, rectB.bottom - 5);
	await frames();
	expect(onMoveB).toHaveBeenCalledOnce();
	expect(names(rootB)).toEqual(['Четвёртый', 'Первый']);

	itemByName('Второй', rootC).focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();

	expect(rootB.querySelector('[data-dragging]')).toBeNull();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveB).toHaveBeenCalledOnce();
	expect(names(rootB)).toEqual(['Четвёртый', 'Первый']);

	gate.resolve();
	await frames();
	await expect.poll(() => rootB.hasAttribute('data-busy'), { timeout: 1000 }).toBe(false);
	expect(names(rootB)).toEqual(['Четвёртый']);
});

test('SO-12: disabled список и fieldset:disabled не принимают элементы', async () => {
	const onMoveB = vi.fn();
	const onMoveC = vi.fn();
	const onReorderA = vi.fn();

	await render(
		<div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='deny'
				listId='a'
				items={items.slice(0, 1)}
				getKey={getItemKey}
				onReorder={onReorderA}
				renderItem={renderContent}
			/>
			<fieldset disabled style={{ border: 0, padding: 0, margin: 0 }}>
				<Sortable
					data-testid='list-b'
					style={{ width: 150 }}
					group='deny'
					listId='b'
					items={items.slice(3, 4)}
					getKey={getItemKey}
					onMove={onMoveB}
					renderItem={renderContent}
				/>
			</fieldset>
			<Sortable
				data-testid='list-c'
				style={{ width: 150 }}
				group='deny'
				listId='c'
				items={items.slice(1, 2)}
				getKey={getItemKey}
				disabled
				onMove={onMoveC}
				renderItem={renderContent}
			/>
		</div>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');
	const rootC = rootByTestId('list-c');

	for (const target of [rootB, rootC]) {
		startDrag(itemByName('Первый', rootA));
		await frames();
		const rect = target.getBoundingClientRect();

		pointer('pointermove', document, rect.left + rect.width / 2, rect.bottom - 5);
		await frames();
		expect(target.querySelector('[data-sortable-placeholder]')).toBeNull();
		pointer('pointerup', document, rect.left + rect.width / 2, rect.bottom - 5);
		await frames();
	}

	itemByName('Первый', rootA).focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveB).not.toHaveBeenCalled();
	expect(onMoveC).not.toHaveBeenCalled();
	expect(onReorderA).not.toHaveBeenCalled();
});

test('SO-8: перед постановкой с клавиатуры canDrop проверяется заново', async () => {
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => void>();
	const board = (canDrop: boolean) => (
		<div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='check'
				listId='a'
				items={items.slice(0, 1)}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='check'
				listId='b'
				items={items.slice(1, 2)}
				getKey={getItemKey}
				canDrop={() => canDrop}
				onMove={onMoveB}
				renderItem={renderContent}
			/>
		</div>
	);
	const screen = await render(board(true));
	const source = itemByName('Первый', rootByTestId('list-a'));

	source.focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await screen.rerender(board(false));
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveB).not.toHaveBeenCalled();
});

test('SO-8: при отпускании указателя canDrop проверяется заново', async () => {
	const onMoveB = vi.fn<(event: SortableMoveEvent<Item>) => void>();
	const board = (canDrop: boolean) => (
		<div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='release'
				listId='a'
				items={items.slice(0, 1)}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='release'
				listId='b'
				items={items.slice(1, 2)}
				getKey={getItemKey}
				canDrop={() => canDrop}
				onMove={onMoveB}
				renderItem={renderContent}
			/>
		</div>
	);
	const screen = await render(board(true));
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');

	startDrag(itemByName('Первый', rootA));
	await frames();
	const rectB = rootB.getBoundingClientRect();

	pointer('pointermove', document, rectB.left + rectB.width / 2, rectB.bottom - 5);
	await frames();
	expect(rootB.querySelector('[data-sortable-placeholder]')).not.toBeNull();
	await screen.rerender(board(false));
	await frames();
	pointer('pointerup', document, rectB.left + rectB.width / 2, rectB.bottom - 5);
	await frames();

	expect(onMoveB).not.toHaveBeenCalled();
	expect(rootB.querySelector('[data-sortable-placeholder]')).toBeNull();
});

test('SO-7: Esc возвращает фокус в свой список при одинаковых ключах', async () => {
	const duplicateItems = [
		{ id: 1, name: 'Первый' },
		{ id: 2, name: 'Второй' }
	];

	await render(
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable items={duplicateItems} getKey={getItemKey} renderItem={renderContent}/>
			<Sortable items={duplicateItems} getKey={getItemKey} renderItem={renderContent}/>
		</div>
	);
	const roots = [...document.querySelectorAll<HTMLElement>('[role="list"]')];
	const secondRoot = roots[1];

	if (!secondRoot) {
		throw new Error('Второй список не найден');
	}

	const secondFirst = itemByName('Первый', secondRoot);

	secondFirst.focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard('{Escape}');
	await frames();

	expect(document.activeElement).toBe(secondFirst);
});

test('SO-7: постановка возвращает фокус в свой список при одинаковых ключах', async () => {
	const duplicateItems = [
		{ id: 1, name: 'Первый' },
		{ id: 2, name: 'Второй' }
	];
	const onReorder = vi.fn();

	await render(
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable items={duplicateItems} getKey={getItemKey} renderItem={renderContent}/>
			<Sortable items={duplicateItems} getKey={getItemKey} onReorder={onReorder} renderItem={renderContent}/>
		</div>
	);
	const roots = [...document.querySelectorAll<HTMLElement>('[role="list"]')];
	const secondRoot = roots[1];

	if (!secondRoot) {
		throw new Error('Второй список не найден');
	}

	const secondFirst = itemByName('Первый', secondRoot);

	secondFirst.focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onReorder).toHaveBeenCalledOnce();
	expect(document.activeElement).toBe(secondFirst);
});

test('SO-11: после переноса мышью фокус возвращается на ту же ручку', async () => {
	await render(<Controlled initial={threeItems} handle/>);
	const handle = handleByName('Первый');

	handle.focus();
	startDrag(handle);
	await frames();
	const point = moveTo(itemByName('Третий'), 'after');

	await frames();
	pointer('pointerup', document, point.clientX, point.clientY);
	await frames();

	expect(names()).toEqual(['Второй', 'Третий', 'Первый']);
	expect(document.activeElement).toBe(handle);
});

test('SO-11: после отмены перетаскивания мышью фокус возвращается на ту же ручку', async () => {
	await render(<Controlled initial={threeItems} handle/>);
	const handle = handleByName('Первый');

	handle.focus();
	startDrag(handle);
	await frames();
	moveTo(itemByName('Третий'), 'after');
	await frames();
	await userEvent.keyboard('{Escape}');
	await frames();

	expect(document.activeElement).toBe(handle);
});

test('SO-5: у нижнего края второй колонки прокручивается её корень', async () => {
	await render(
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150, height: 120, overflow: 'auto' }}
				group='scroll'
				listId='a'
				items={manyItems}
				getKey={getItemKey}
				renderItem={(item: Item) => <div style={{ height: 40 }}>{item.name}</div>}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150, height: 120, overflow: 'auto' }}
				group='scroll'
				listId='b'
				items={manyItems}
				getKey={getItemKey}
				renderItem={(item: Item) => <div style={{ height: 40 }}>{item.name}</div>}
			/>
		</div>
	);
	const rootA = rootByTestId('list-a');
	const rootB = rootByTestId('list-b');

	expect(rootB.scrollHeight).toBeGreaterThan(rootB.clientHeight);
	startDrag(itemByName('Элемент 1', rootA));
	await frames();
	const rectB = rootB.getBoundingClientRect();

	pointer('pointermove', document, rectB.left + rectB.width / 2, rectB.bottom - 5);
	await expect.poll(() => rootB.scrollTop, { timeout: 1000 }).toBeGreaterThan(0);
	await userEvent.keyboard('{Escape}');
	await frames();
});

test('SO-2: без ручки тяга с подписи флажка не начинается, клик переключает флажок', async () => {
	const onReorder = vi.fn();

	await render(
		<Controlled
			initial={threeItems}
			onReorder={onReorder}
			itemRender={(item: Item) => (
				<div>
					<Checkbox>Готово</Checkbox>
					<span>{item.name}</span>
				</div>
			)}
		/>
	);
	const item = itemByName('Первый');
	const input = item.querySelector<HTMLInputElement>('input[type="checkbox"]');

	if (!input) {
		throw new Error('Флажок не найден');
	}

	const caption = input.nextElementSibling;

	if (!(caption instanceof HTMLElement)) {
		throw new Error('Подпись флажка не найдена');
	}

	startDrag(caption);
	await frames();

	expect(ghost()).toBeNull();
	expect(item.hasAttribute('data-dragging')).toBe(false);

	await userEvent.click(caption);
	await frames();

	expect(input.checked).toBe(true);
	expect(onReorder).not.toHaveBeenCalled();
});

test('SO-1: onKeyDown страницы получает Escape вне перетаскивания', async () => {
	const onKeyDown = vi.fn();

	await render(
		<Sortable
			items={threeItems}
			getKey={getItemKey}
			onKeyDown={onKeyDown}
			renderItem={renderContent}
		/>
	);
	const first = itemByName('Первый');

	first.focus();
	await userEvent.keyboard('{Escape}');
	await frames();

	expect(onKeyDown).toHaveBeenCalledOnce();
});

test('SO-1: preventDefault в onPointerDown страницы отменяет начало тяги', async () => {
	const onPointerDown = vi.fn();

	await render(
		<Sortable
			items={threeItems}
			getKey={getItemKey}
			onPointerDown={(event) => {
				onPointerDown(event);
				event.preventDefault();
			}}
			renderItem={renderContent}
		/>
	);

	startDrag(itemByName('Первый'));
	await frames();

	expect(onPointerDown).toHaveBeenCalled();
	expect(ghost()).toBeNull();
	expect(root().querySelector('[data-dragging]')).toBeNull();
});

test('SO-8: список, вышедший из группы, пока элемент несли с клавиатуры, его не принимает', async () => {
	const onMoveB = vi.fn();
	const lists = (groupB: string) => (
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='leave'
				listId='a'
				items={threeItems}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group={groupB}
				listId='b'
				items={items.slice(3, 4)}
				getKey={getItemKey}
				onMove={onMoveB}
				renderItem={renderContent}
			/>
		</div>
	);
	const screen = await render(lists('leave'));

	itemByName('Первый', rootByTestId('list-a')).focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await screen.rerender(lists('other'));
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveB).not.toHaveBeenCalled();
});

test('SO-10: перенос с клавиатуры отклонён, фокус возвращается на элемент в исходном списке', async () => {
	const gate = deferred();

	await render(
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group='back'
				listId='a'
				items={threeItems}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='back'
				listId='b'
				items={items.slice(3, 4)}
				getKey={getItemKey}
				onMove={() => gate.promise}
				renderItem={renderContent}
			/>
		</div>
	);

	itemByName('Первый', rootByTestId('list-a')).focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await userEvent.keyboard(' ');
	await frames();
	gate.reject(new Error('нет'));
	await frames();

	expect(document.activeElement).toBe(itemByName('Первый', rootByTestId('list-a')));
});

test('SO-8: исходный список вышел из группы, пока элемент несли с клавиатуры: перенос не происходит', async () => {
	const onMoveB = vi.fn();
	const lists = (groupA: string) => (
		<div style={{ display: 'flex', gap: 16 }}>
			<Sortable
				data-testid='list-a'
				style={{ width: 150 }}
				group={groupA}
				listId='a'
				items={threeItems}
				getKey={getItemKey}
				renderItem={renderContent}
			/>
			<Sortable
				data-testid='list-b'
				style={{ width: 150 }}
				group='source'
				listId='b'
				items={items.slice(3, 4)}
				getKey={getItemKey}
				onMove={onMoveB}
				renderItem={renderContent}
			/>
		</div>
	);
	const screen = await render(lists('source'));

	itemByName('Первый', rootByTestId('list-a')).focus();
	await userEvent.keyboard(' ');
	await frames();
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await screen.rerender(lists('other'));
	await frames();
	await userEvent.keyboard(' ');
	await frames();

	expect(onMoveB).not.toHaveBeenCalled();
});
