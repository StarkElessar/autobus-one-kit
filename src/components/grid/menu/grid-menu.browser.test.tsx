import '#styles/tokens.css';

import { StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import {
	Grid,
	type GridColumn,
	type GridColumnsState,
	type GridQuery,
	useGridColumnMenu,
	useGridColumns,
	useGridGrouping,
	useGridSorting
} from '../index';

interface Order {
	id: number;
	city: string;
}

const rows: Order[] = Array.from({ length: 30 }, (_, id) => ({ id, city: id % 2 ? 'Минск' : 'Казань' }));

const columns: Array<GridColumn<Order>> = [
	{ id: 'check', menu: false, width: 30, cell: () => null },
	{ id: 'id', title: 'Id', cell: ({ id }) => id, groupValue: ({ id }) => id },
	{ id: 'city', title: 'Город', cell: ({ city }) => city, groupValue: ({ city }) => city },
	{ id: 'note', title: <i>Заметка</i>, sortable: false, cell: () => 'нет' }
];

const onQueryChange = vi.fn<(query: GridQuery) => void>();
const onStateChange = vi.fn<(state: GridColumnsState) => void>();

interface ExampleProps {
	given?: Array<GridColumn<Order>>;
	state?: GridColumnsState;
	manual?: boolean;
	/** Без колонок: пункты есть только у сортируемых. */
	onlySorting?: boolean;
	width?: number;
}

function Example({
	given = columns,
	state = {},
	manual,
	onlySorting = false,
	width = 600
}: ExampleProps) {
	const [query, setQuery] = useState<GridQuery>({ page: 3, pageSize: 20 });
	const change = (next: GridQuery) => {
		onQueryChange(next);
		setQuery(next);
	};
	const gridColumns = useGridColumns<Order>({ defaultState: state, onStateChange });
	const sorting = useGridSorting<Order>({ query, onQueryChange: change });
	const grouping = useGridGrouping<Order>({ query, onQueryChange: change, manual });
	const menu = useGridColumnMenu(onlySorting ? [sorting] : [sorting, grouping, gridColumns]);

	return (
		<div data-testid='page' style={{ blockSize: 350, overflow: 'auto' }}>
			<div style={{ inlineSize: width, blockSize: 900 }}>
				<Grid
					columns={given}
					rows={rows}
					getRowKey={({ id }) => id}
					height={300}
					features={[gridColumns, sorting, grouping, menu]}
				/>
			</div>
		</div>
	);
}

const example = (props: ExampleProps = {}) => <StrictMode><Example {...props}/></StrictMode>;

const table = () => page.getByRole('table').element() as HTMLTableElement;
const heads = () => [...table().tHead?.rows[0]?.cells ?? []].map((cell) => cell.dataset.column);
const trigger = (name: string) => page.getByRole('button', { name: `Меню столбца: ${name}` });
const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
const check = (name: string) => page.getByRole('menuitemcheckbox', { name, exact: true });
const menus = () => page.getByRole('menu').elements().length;
const texts = () => page.getByRole('menuitem').elements().map(({ textContent }) => textContent);
const openSub = async (column: string, name: string) => {
	await trigger(column).click();
	await item(name).click();
};
const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await userEvent.unhover(document.body);
});

test('GM-1: кнопка открывает меню с пунктами подключённых возможностей', async () => {
	await render(example());
	expect(page.getByRole('button', { name: /^Меню столбца/ }).elements().map(({ ariaLabel }) => ariaLabel))
		.toEqual(['Меню столбца: Id', 'Меню столбца: Город', 'Меню столбца: note']);

	await trigger('Город').click();
	await expect.element(trigger('Город')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(trigger('Id')).toHaveAttribute('aria-expanded', 'false');
	expect(texts()).toEqual([
		'Сортировка по возрастанию', 'Сортировка по убыванию', 'Группировать по столбцу', 'Столбцы', 'Место столбца'
	]);
	expect(page.getByRole('separator').elements()).toHaveLength(2);

	// второе нажатие закрывает, нажатие на соседнюю открывает её меню
	await trigger('Город').click();
	expect(menus()).toBe(0);
	await trigger('Город').click();
	await trigger('note').click();
	expect(texts()).toEqual(['Столбцы', 'Место столбца']);
	expect(onQueryChange).not.toHaveBeenCalled();
	expect(onStateChange).not.toHaveBeenCalled();
});

test('GM-1: нет пунктов, нет и кнопки', async () => {
	await render(example({ onlySorting: true }));

	expect(page.getByRole('button', { name: /^Меню столбца/ }).elements()).toHaveLength(2);
});

test('GM-1: с клавиатуры выделен первый пункт, Esc возвращает фокус на кнопку', async () => {
	await render(example());
	(trigger('Город').element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
	await expect.element(item('Сортировка по возрастанию')).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.element(trigger('Город')).toHaveFocus();
});

test('GM-1: с кнопки перетаскивание не начинается', async () => {
	await render(example());
	const button = trigger('Город').element();
	const { left, top } = button.getBoundingClientRect();
	const init = { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: 'mouse', clientX: left + 5, clientY: top + 5 };

	button.dispatchEvent(new PointerEvent('pointerdown', init));
	window.dispatchEvent(new PointerEvent('pointermove', { ...init, clientX: left - 60 }));
	await frames();
	expect(document.querySelector('[popover]:popover-open')).toBeNull();
	window.dispatchEvent(new PointerEvent('pointerup', init));
});

test('GM-2: сортировка из меню', async () => {
	await render(example());
	await trigger('Город').click();
	await item('Сортировка по убыванию').click();
	expect(menus()).toBe(0);
	expect(onQueryChange).toHaveBeenLastCalledWith({ page: 1, pageSize: 20, sort: { columnId: 'city', direction: 'desc' } });

	await trigger('Город').click();
	await expect.element(item('Сортировка по убыванию')).toHaveAttribute('aria-current', 'true');
	expect(item('Сортировка по возрастанию').element().hasAttribute('aria-current')).toBe(false);
	await item('Сортировка по возрастанию').click();
	expect(onQueryChange.mock.lastCall?.[0].sort).toEqual({ columnId: 'city', direction: 'asc' });

	await trigger('Город').click();
	await item('Сортировка по возрастанию').click();
	expect(onQueryChange.mock.lastCall?.[0].sort).toBeNull();
});

test('GM-3: колонки пропадают сразу, меню остаётся на месте', async () => {
	await render(example());
	await openSub('Город', 'Столбцы');
	expect(page.getByRole('menuitemcheckbox').elements().map(({ textContent }) => textContent)).toEqual(['Id', 'Город', 'Заметка']);

	const place = () => page.getByRole('menu').elements().map((element) => {
		const { x, y } = element.getBoundingClientRect();

		return [Math.round(x), Math.round(y)];
	});

	// скрыли ту, из которой открыто меню
	await frames();
	const before = place();

	await check('Город').click();
	await frames();
	expect(heads()).toEqual(['check', 'id', 'note']);
	expect(place()).toEqual(before);
	await expect.element(check('Город')).not.toBeChecked();

	await check('Id').click();
	expect(heads()).toEqual(['check', 'note']);
	// последнюю не скрыть
	await expect.element(check('Заметка')).toHaveAttribute('aria-disabled', 'true');
	await check('Заметка').click({ force: true });
	expect(heads()).toEqual(['check', 'note']);
	expect(onStateChange).not.toHaveBeenCalled();
});

test('GM-3: у колонки без названия в списке её имя', async () => {
	await render(example({ given: [...columns, { id: 'extra', cell: () => null }] }));
	await openSub('Город', 'Столбцы');
	await expect.element(check('extra')).toBeChecked();
});

test('GM-4: набор колонок уходит странице один раз, при закрытии', async () => {
	await render(example({ state: { visible: { note: false }, widths: { id: 90 } } }));
	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await check('Заметка').click();
	await check('Город').click();
	await check('Город').click();
	expect(onStateChange).not.toHaveBeenCalled();
	await page.getByTestId('page').click({ position: { x: 300, y: 330 } });

	expect(menus()).toBe(0);
	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ visible: { id: false, note: true }, widths: { id: 90 } });
	expect(heads()).toEqual(['check', 'city', 'note']);

	// ничего не изменилось
	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await check('Id').click();
	await userEvent.keyboard('{Escape}{Escape}');
	expect(menus()).toBe(0);
	expect(onStateChange).toHaveBeenCalledOnce();

	// и после этого всё работает
	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await userEvent.keyboard('{Escape}{Escape}');
	expect(onStateChange).toHaveBeenCalledTimes(2);
});

test('GM-4: вместе с другим пунктом набор не теряется', async () => {
	await render(example());
	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await item('Место столбца').click();
	await item('Закрепить').click();

	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ visible: { id: false }, pinned: { city: true } });
	expect(heads()).toEqual(['city', 'check', 'note']);
});

test('GM-5: группировка из меню', async () => {
	await render(example());
	await trigger('Город').click();
	await item('Группировать по столбцу').click();
	expect(onQueryChange.mock.lastCall?.[0]).toEqual({ page: 1, pageSize: 20, groups: [{ columnId: 'city', direction: 'asc' }] });

	// следующая встаёт внутрь прежней
	await trigger('Id').click();
	await item('Группировать по столбцу').click();
	expect(onQueryChange.mock.lastCall?.[0].groups?.map(({ columnId }) => columnId)).toEqual(['city', 'id']);
	await trigger('Id').click();
	await item('Убрать группировку').click();
	expect(onQueryChange.mock.lastCall?.[0].groups?.map(({ columnId }) => columnId)).toEqual(['city']);

	// отступ группы не колонка: в списке и в порядке его нет
	await openSub('Город', 'Столбцы');
	expect(page.getByRole('menuitemcheckbox').elements()).toHaveLength(3);
	await userEvent.keyboard('{Escape}{Escape}');

	await trigger('Город').click();
	await item('Убрать группировку').click();
	expect(onQueryChange.mock.lastCall?.[0].groups).toEqual([]);

	await trigger('note').click();
	expect(texts()).toEqual(['Столбцы', 'Место столбца']);
});

test('GM-5: с manual группировка ждёт кнопки', async () => {
	await render(example({ manual: true }));
	await trigger('Город').click();
	await item('Группировать по столбцу').click();
	expect(onQueryChange).not.toHaveBeenCalled();
	await page.getByRole('button', { name: 'Применить' }).click();
	expect(onQueryChange).toHaveBeenCalledOnce();
});

test('GM-6: колонку закрепляют и двигают', async () => {
	await render(example({ state: { visible: { city: false } } }));
	await openSub('Id', 'Место столбца');
	await expect.element(item('Сдвинуть влево')).toBeDisabled();

	// через скрытую колонку
	await item('Сдвинуть вправо').click();
	expect(onStateChange.mock.lastCall?.[0].order).toEqual(['city', 'note', 'id']);
	expect(heads()).toEqual(['check', 'note', 'id']);

	await openSub('Id', 'Место столбца');
	await expect.element(item('Сдвинуть вправо')).toBeDisabled();
	await item('Сдвинуть влево').click();
	expect(heads()).toEqual(['check', 'id', 'note']);

	await openSub('note', 'Место столбца');
	await item('Закрепить').click();

	// через границу закреплённых не переходит
	await openSub('Id', 'Место столбца');
	await expect.element(item('Сдвинуть влево')).toBeDisabled();
	await item('Закрепить').click();
	expect(heads()).toEqual(['id', 'note', 'check']);
	await openSub('note', 'Место столбца');
	await expect.element(item('Сдвинуть вправо')).toBeDisabled();
	await userEvent.keyboard('{Escape}{Escape}');
	await openSub('Id', 'Место столбца');
	await item('Открепить').click();
	expect(onStateChange.mock.lastCall?.[0].pinned).toEqual({ id: false, note: true });
});

test('GM-7: прокрутка грида меню не закрывает, страницы закрывает', async () => {
	await render(example());
	await trigger('Город').click();
	table().parentElement?.scrollTo(0, 100);
	await frames();
	expect(menus()).toBe(1);

	page.getByTestId('page').element().scrollTo(0, 50);
	await expect.poll(menus).toBe(0);
});

test('GM-7: скрыли колонку, и место прокрутки сменилось само: меню открыто', async () => {
	const wide = columns.map((column) => ({ ...column, width: 200 }));

	await render(example({ given: wide, width: 350 }));
	const scroller = table().parentElement as HTMLElement;

	scroller.scrollLeft = 1000;
	await frames();
	const { scrollLeft } = scroller;

	await openSub('note', 'Столбцы');
	await check('Id').click();
	await frames();
	expect(scroller.scrollLeft).toBeLessThan(scrollLeft);
	expect(menus()).toBe(2);
});

test('GM-7: длинный список столбцов помещается на экран', async () => {
	const many = Array.from({ length: 80 }, (_, index): GridColumn<Order> => ({
		id: `c${String(index)}`,
		title: `Колонка ${String(index)}`,
		cell: () => null
	}));

	await render(example({ given: many }));
	await openSub('Колонка 0', 'Столбцы');
	await frames();
	const popup = page.getByRole('menu').nth(1).element().parentElement as HTMLElement;
	const { top, bottom } = popup.getBoundingClientRect();

	expect(top).toBeGreaterThanOrEqual(0);
	expect(bottom).toBeLessThanOrEqual(window.innerHeight);
	expect(popup.scrollHeight).toBeGreaterThan(popup.clientHeight);
});

test('GM-8: кнопки уезжают под закреплённую колонку вместе со своими', async () => {
	const wide = columns.slice(1).map((column) => ({ ...column, width: 200 }));

	await render(example({ given: wide, width: 250, state: { pinned: { id: true } } }));
	const pinned = table().querySelector('[data-column="id"]') as Element;
	const button = trigger('Город').element();
	const getCenter = (element: Element) => {
		const { left, top, width, height } = element.getBoundingClientRect();

		return [left + width / 2, top + height / 2] as const;
	};
	const scroller = table().parentElement as HTMLElement;

	// кнопка «Города» ровно под серединой закреплённой шапки
	scroller.scrollLeft = getCenter(button)[0] - getCenter(pinned)[0];
	await frames();
	const [x, y] = getCenter(button);

	expect(Math.abs(x - getCenter(pinned)[0])).toBeLessThan(2);
	expect(pinned.contains(document.elementFromPoint(x, y))).toBe(true);
});

test('GM-4: страница сама сменила набор, пока меню открыто', async () => {
	function Controlled({ visible }: { visible: Record<string, boolean> }) {
		const gridColumns = useGridColumns<Order>({ state: { visible }, onStateChange });
		const menu = useGridColumnMenu([gridColumns]);

		return <Grid columns={columns} rows={rows} getRowKey={({ id }) => id} height={300} features={[gridColumns, menu]}/>;
	}

	const { rerender } = await render(<Controlled visible={{}}/>);

	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await rerender(<Controlled visible={{ id: false }}/>);
	await check('Id').click();
	await expect.element(check('Id')).toBeChecked();
	expect(heads()).toEqual(['check', 'id', 'city', 'note']);
	await userEvent.keyboard('{Escape}{Escape}');
	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ visible: { id: true } });

	// настройки сбросили, а колонка по описанию видна
	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await rerender(<Controlled visible={{}}/>);
	await check('Id').click();
	expect(heads()).toEqual(['check', 'city', 'note']);
	await userEvent.keyboard('{Escape}{Escape}');
	expect(onStateChange).toHaveBeenLastCalledWith({ visible: { id: false } });
	expect(onStateChange).toHaveBeenCalledTimes(2);
});

test('GM-4: страница убрала колонку, из которой открыто меню: изменения не теряются', async () => {
	const { rerender } = await render(example());

	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await rerender(example({ given: columns.filter(({ id }) => id !== 'city') }));
	expect(menus()).toBe(2);
	expect(texts()).toEqual(['Столбцы', 'Место столбца']);
	await userEvent.keyboard('{Escape}{Escape}');
	expect(menus()).toBe(0);
	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ visible: { id: false } });

	await trigger('note').click();
	expect(menus()).toBe(1);
});

test('GM-3: кнопку скрыли вместе с колонкой: фокус остаётся в шапке', async () => {
	await render(example());
	await openSub('Город', 'Столбцы');
	await check('Город').click();
	await userEvent.keyboard('{Escape}{Escape}');
	await expect.element(trigger('Id')).toHaveFocus();

	// скрыли и вернули: кнопка уже новая
	await openSub('note', 'Столбцы');
	await check('Заметка').click();
	await check('Заметка').click();
	await userEvent.keyboard('{Escape}{Escape}');
	await expect.element(trigger('note')).toHaveFocus();
});

test('GM-3: раздел страницы стал недоступным: меню закрывается', async () => {
	const view = (disabled: boolean) => <fieldset disabled={disabled}>{example()}</fieldset>;
	const { rerender } = await render(view(false));

	await openSub('Город', 'Столбцы');
	await rerender(view(true));
	await expect.poll(menus).toBe(0);
	await rerender(view(false));
	expect(menus()).toBe(0);
});

test('GM-4: вернули как было, а потом настройки сменила страница: верна страница', async () => {
	function Controlled({ visible, given = columns }: { visible: Record<string, boolean>; given?: typeof columns }) {
		const gridColumns = useGridColumns<Order>({ state: { visible }, onStateChange });
		const menu = useGridColumnMenu([gridColumns]);

		return <Grid columns={given} rows={rows} getRowKey={({ id }) => id} height={300} features={[gridColumns, menu]}/>;
	}

	const { rerender } = await render(<Controlled visible={{}}/>);

	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await check('Id').click();
	await rerender(<Controlled visible={{ id: false }}/>);
	expect(heads()).toEqual(['check', 'city', 'note']);
	await userEvent.keyboard('{Escape}{Escape}');
	expect(onStateChange).not.toHaveBeenCalled();

	// пока меню открыто, колонка стала скрытой по своему описанию
	await rerender(<Controlled visible={{}}/>);
	await openSub('Город', 'Столбцы');
	await check('Id').click();
	await rerender(<Controlled visible={{}} given={columns.map((column) => column.id === 'id' ? { ...column, hidden: true } : column)}/>);
	await check('Id').click();
	await expect.element(check('Id')).toBeChecked();
	await userEvent.keyboard('{Escape}{Escape}');
	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ visible: { id: true } });
});

test('GM-3: меню закрывается с недоступным разделом, даже если свою колонку уже скрыли', async () => {
	const view = (disabled: boolean) => <fieldset disabled={disabled}>{example()}</fieldset>;
	const { rerender } = await render(view(false));

	await openSub('Город', 'Столбцы');
	await check('Город').click();
	await rerender(view(true));
	await expect.poll(menus).toBe(0);
});

test('GM-9: кнопка не перекрывает край, за который тянут ширину, название не заходит под кнопку', async () => {
	const title = 'Длинное название, которое переносится на несколько строк';

	const given: Array<GridColumn<Order>> = [
		{ id: 'id', title, width: 120, cell: ({ id }) => id },
		{ id: 'city', title: 'Город', cell: ({ city }) => city }
	];

	await render(example({ given, width: 400 }));

	const button = trigger(title).element();
	const head = button.closest('th') as HTMLTableCellElement;
	const { left, right, top, height } = button.getBoundingClientRect();
	const edge = head.getBoundingClientRect().right;

	// край тянется на всю свою ширину, в том числе напротив кнопки
	for (let x = edge - 1; x > right; x--) {
		expect(getComputedStyle(document.elementFromPoint(x, top + height / 2) as Element).cursor).toBe('col-resize');
	}

	expect(edge - right).toBeGreaterThanOrEqual(6);

	const range = document.createRange();
	const text = document.createTreeWalker(head, NodeFilter.SHOW_TEXT).nextNode() as Text;

	range.selectNodeContents(text);
	expect(range.getBoundingClientRect().right).toBeLessThanOrEqual(left + 1);
});
