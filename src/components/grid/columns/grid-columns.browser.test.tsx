import '#styles/tokens.css';

import { type ComponentProps, StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { Grid, type GridColumn, type GridColumnsOptions, type GridColumnsState, useGridColumns } from '../index';

interface Order {
	id: number;
	client: string;
	city: string;
	sum: number;
}

const rows: Order[] = Array.from({ length: 4 }, (_, index) => ({ id: index + 1, client: 'Анна', city: 'Минск', sum: index }));
const drawn = vi.fn();
const onStateChange = vi.fn<(state: GridColumnsState) => void>();
const onHeadClick = vi.fn();
const setPointerCapture = vi.fn();

const columns: Array<GridColumn<Order>> = [
	{
		id: 'id', title: 'Id', width: 60, cell: ({ id }) => {
			drawn(id);

			return id;
		}
	},
	{ id: 'client', title: 'Клиент', width: 120, cell: ({ client }) => client },
	{ id: 'city', title: 'Город', width: 100, cell: ({ city }) => city, footer: 'Итого' },
	{ id: 'sum', title: 'Сумма', width: 120, cell: ({ sum }) => sum }
];

interface ExampleProps extends GridColumnsOptions {
	width?: number;
	columns?: ComponentProps<typeof Grid<Order>>['columns'];
}

function Example({ width = 400, columns: given = columns, ...options }: ExampleProps) {
	const feature = useGridColumns<Order>({ onStateChange, ...options });

	return (
		<div style={{ inlineSize: width + 2 }}>
			<Grid columns={given} rows={rows} getRowKey={({ id }) => id} height={300} features={[feature]} onClick={onHeadClick}/>
		</div>
	);
}

const example = (props: ExampleProps = {}) => <StrictMode><Example {...props}/></StrictMode>;

const table = () => page.getByRole('table').element() as HTMLTableElement;
const scroller = () => table().parentElement as HTMLElement;
const heads = () => page.getByRole('columnheader').elements();
const head = (name: string) => page.getByRole('columnheader', { name, exact: true }).element() as HTMLElement;
const names = () => heads().map(({ textContent }) => textContent);
const firstRow = () => table().querySelector('tr[data-index="0"]') as HTMLElement;
const rect = (element: Element | undefined) => element?.getBoundingClientRect() ?? new DOMRect();
const widths = () => heads().map((element) => rect(element).width);
const bodyWidths = () => [...firstRow().children].map((cell) => rect(cell).width);
const handle = (name: string) => head(name).querySelector('[aria-hidden]') as HTMLElement;
const fire = (element: Element, type: string, x: number) =>
	element.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, pointerId: 1, button: 0, cancelable: true }));
/** Тянет край колонки, кнопку не отпускает. */
const drag = (name: string, distance: number) => {
	const element = handle(name);
	const { right } = rect(head(name));

	element.setPointerCapture = setPointerCapture;
	fire(element, 'pointerdown', right);
	fire(element, 'pointermove', right + distance / 2);
	fire(element, 'pointermove', right + distance);

	return element;
};
const frame = () => new Promise(requestAnimationFrame);

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('GC-1: настройки действуют поверх описания колонок', async () => {
	const { rerender } = await render(example());

	expect(names()).toEqual(['Id', 'Клиент', 'Город', 'Сумма']);

	const state: GridColumnsState = {
		order: ['sum', 'old', 'id', 'sum'],
		visible: { city: false, old: true },
		pinned: { id: true, old: true },
		widths: { sum: 150, old: 10 }
	};

	// client в порядке не назван: стоит после id, за которой описан
	await rerender(example({ state }));
	expect(names()).toEqual(['Id', 'Сумма', 'Клиент']);
	expect(widths()[1]).toBe(150);

	await rerender(example({ state: { order: ['city'] } }));
	expect(names()).toEqual(['Id', 'Клиент', 'Город', 'Сумма']);

	const described = columns.map((column) => ({ ...column, hidden: column.id === 'sum', pinned: column.id === 'city' }));

	await rerender(example({ state: {}, columns: described }));
	expect(names()).toEqual(['Город', 'Id', 'Клиент']);
	await rerender(example({ state: { visible: { sum: true }, pinned: { city: false } }, columns: described }));
	expect(names()).toEqual(['Id', 'Клиент', 'Город', 'Сумма']);

	// о чём в настройках не сказано, остаётся как в описании
	await rerender(example({ state: { visible: { id: true }, pinned: { id: false } }, columns: described }));
	expect(names()).toEqual(['Город', 'Id', 'Клиент']);
});

test('GC-2: у скрытой колонки нет ни шапки, ни ячеек, ни итога', async () => {
	const { rerender } = await render(example({ state: { visible: { client: false } } }));

	expect(names()).toEqual(['Id', 'Город', 'Сумма']);
	expect(firstRow().textContent).toBe('1Минск0');
	expect(table().tFoot?.rows[0]?.cells).toHaveLength(3);
	expect(table().querySelectorAll('col')).toHaveLength(3);

	// ушла единственная колонка с итогом
	await rerender(example({ state: { visible: { city: false } } }));
	expect(table().tFoot).toBeNull();

	await rerender(example({ state: { visible: { id: false, client: false, city: false, sum: false } } }));
	expect(heads()).toHaveLength(0);
});

test('GC-3: закреплённые колонки не двигаются при прокрутке вбок', async () => {
	const pinned = { pinned: { client: true, id: true } };
	const { rerender } = await render(example({ width: 250, state: pinned }));
	const { left } = rect(scroller());

	scroller().scrollLeft = 100;
	await frame();

	for (const cells of [heads(), [...firstRow().children], [...table().tFoot?.rows[0]?.cells ?? []]]) {
		expect(rect(cells[0]).left).toBeCloseTo(left, 0);
		expect(rect(cells[1]).left).toBeCloseTo(left + 60, 0);
		expect(rect(cells[2]).left).toBeCloseTo(left + 80, 0);
	}

	// линия между колонками везде одна
	for (const part of [table().tHead, table().tBodies[0], table().tFoot]) {
		const lines = [...part?.querySelector('tr:not([aria-hidden])')?.children ?? []]
			.map((cell) => getComputedStyle(cell)).map(({ borderLeftWidth, borderRightWidth }) => `${borderLeftWidth} ${borderRightWidth}`);

		expect(lines).toEqual(['0px 0px', '1px 1px', '0px 0px', '1px 0px']);
	}

	// под закреплённой ячейкой ничего не просвечивает
	const { top } = rect(firstRow());

	expect(document.elementFromPoint(left + 100, top + 10)?.closest('td')).toBe(firstRow().children[1]);
	expect(getComputedStyle(firstRow().children[1] as Element).backgroundColor).toBe('rgb(255, 255, 255)');
	expect(getComputedStyle(firstRow().children[1] as Element).borderRightWidth).toBe('1px');
	expect(getComputedStyle(firstRow().children[1] as Element).borderRightColor)
		.not.toBe(getComputedStyle(firstRow().children[2] as Element).borderBottomColor);

	// колонки растянуты вдвое: отступ второй закреплённой вырос вместе с ними
	await rerender(example({ width: 800, state: pinned }));
	await frame();
	expect(getComputedStyle(firstRow().children[1] as Element).left).toBe('120px');
	expect(rect(firstRow().children[1]).left).toBeCloseTo(rect(firstRow().children[0]).right, 0);
});

test('GC-4: ширина следует за указателем, строки не перерисовываются', async () => {
	await render(example({ width: 800, defaultState: { pinned: { id: true, client: true } } }));
	await frame();
	expect(widths()).toEqual([120, 240, 200, 240]);
	drawn.mockClear();

	const element = drag('Id', 50);

	expect(widths()).toEqual([170, 240, 200, 240]);
	expect(bodyWidths()).toEqual([170, 240, 200, 240]);
	expect(getComputedStyle(firstRow().children[1] as Element).left).toBe('170px');
	expect(onStateChange).not.toHaveBeenCalled();

	fire(element, 'lostpointercapture', 0);
	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({
		pinned: { id: true, client: true },
		widths: { id: 170, client: 240, city: 200, sum: 240 }
	});
	await frame();
	expect(widths()).toEqual([170, 240, 200, 240]);
	expect(drawn).not.toHaveBeenCalled();

	// ширина та же: сообщать не о чем
	fire(drag('Id', 0), 'lostpointercapture', 0);
	expect(onStateChange).toHaveBeenCalledOnce();
	expect(setPointerCapture).toHaveBeenCalledWith(1);

	// место закреплённых считается от новых ширин, хотя свободного места много
	fire(drag('Id', -150), 'lostpointercapture', 0);
	await frame();
	expect(getComputedStyle(firstRow().children[1] as Element).left).toBe('32px');

	// это не клик по шапке, и правая кнопка ничего не тянет
	await userEvent.click(handle('Id'));
	expect(onHeadClick).not.toHaveBeenCalled();
	fire(handle('Id'), 'lostpointercapture', 0);
	handle('Id').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2, clientX: 32 }));
	fire(handle('Id'), 'pointermove', 100);
	expect(widths()[0]).toBe(32);
});

test('GC-4: кнопку отпустили, прежняя ширина не мелькает', async () => {
	await render(example());
	fire(drag('Клиент', 40), 'lostpointercapture', 0);

	// кадра ещё не было: его нарисовали бы с тем, что есть сейчас
	expect(widths()).toEqual([60, 160, 100, 120]);
	expect(bodyWidths()).toEqual([60, 160, 100, 120]);
});

test('GC-4: ширина скрытой колонки не теряется', async () => {
	await render(example({ defaultState: { visible: { city: false }, widths: { city: 250 } } }));
	fire(drag('Id', 10), 'lostpointercapture', 0);
	expect(onStateChange.mock.lastCall?.[0].widths?.['city']).toBe(250);
});

test('GC-5: Esc возвращает прежнюю ширину', async () => {
	const onKeyDown = vi.fn();

	window.addEventListener('keydown', onKeyDown);
	const { unmount } = await render(example({ state: {} }));
	const element = drag('Клиент', 40);

	expect(widths()).toEqual([60, 160, 100, 120]);
	await userEvent.keyboard('{Escape}');
	expect(widths()).toEqual([60, 120, 100, 120]);
	expect(onKeyDown).not.toHaveBeenCalled();
	fire(element, 'pointermove', 500);
	fire(element, 'lostpointercapture', 0);
	expect(widths()).toEqual([60, 120, 100, 120]);
	expect(onStateChange).not.toHaveBeenCalled();

	// страница новую ширину не приняла
	fire(drag('Клиент', 40), 'lostpointercapture', 0);
	expect(onStateChange).toHaveBeenCalledOnce();
	await frame();
	expect(widths()).toEqual([60, 120, 100, 120]);

	// палец ушёл в прокрутку
	const cancelled = drag('Клиент', 40);

	fire(cancelled, 'pointercancel', 0);
	fire(cancelled, 'lostpointercapture', 0);
	expect(onStateChange).toHaveBeenCalledOnce();

	// грид исчез посреди перетаскивания: Esc снова достаётся странице
	drag('Клиент', 40);
	await unmount();
	await userEvent.keyboard('{Escape}');
	expect(onKeyDown).toHaveBeenCalledOnce();
	window.removeEventListener('keydown', onKeyDown);
});

test('GC-5: колонки сменились посреди перетаскивания', async () => {
	const { rerender } = await render(example({ state: {} }));
	const element = drag('Клиент', 40);

	await rerender(example({ state: { visible: { id: false } } }));
	expect(table().style.minInlineSize).toBe('340px');
	expect(widths()[0]).toBeCloseTo(400 * 120 / 340, 0);
	fire(element, 'lostpointercapture', 0);
	expect(onStateChange).not.toHaveBeenCalled();

	// исчезла та самая колонка
	drag('Клиент', 40);
	await rerender(example({ state: { visible: { client: false } } }));
	expect(table().style.minInlineSize).toBe('280px');
	expect(widths().reduce((sum, width) => sum + width, 0)).toBeCloseTo(400, 0);
	expect(widths()[0]).toBeCloseTo(400 * 60 / 280, 0);
});

test('GC-4: дробные ширины соседей не меняются, страница узнаёт через свежий обработчик', async () => {
	const latest = vi.fn();
	const { rerender } = await render(example({ width: 777 }));
	const before = widths();
	const element = drag('Id', 10);

	await rerender(example({ width: 777, onStateChange: latest }));
	expect(widths().slice(1, 3)).toEqual(before.slice(1, 3));
	fire(element, 'lostpointercapture', 0);
	expect(onStateChange).not.toHaveBeenCalled();
	expect(latest).toHaveBeenCalledOnce();
});

test('GC-6: двойной клик возвращает ширину из описания', async () => {
	await render(example({ width: 300, defaultState: { widths: { client: 300, city: 150 } } }));
	expect(widths()).toEqual([60, 300, 150, 120]);

	await userEvent.dblClick(handle('Клиент'));
	expect(widths()).toEqual([60, 120, 150, 120]);
	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ widths: { city: 150 } });
});

test('GC-7: свободное место занимает последняя колонка', async () => {
	await render(example({ width: 600 }));
	fire(drag('Id', -50), 'lostpointercapture', 0);
	await frame();
	expect(widths()).toEqual([40, 180, 150, 230]);
	expect(scroller().scrollWidth).toBe(600);
});

test('GC-7: пока ширины не меняли, растягиваются все', async () => {
	await render(example({ width: 800, state: { widths: { old: 100 } } }));
	expect(widths()).toEqual([120, 240, 200, 240]);
});

test('GC-8: уже 32px колонку не сделать', async () => {
	await render(example());
	fire(drag('Город', -300), 'lostpointercapture', 0);
	expect(onStateChange.mock.lastCall?.[0].widths?.['city']).toBe(32);
});

test('GC-9: соседние колонки одной группы под общим заголовком', async () => {
	const grouped = columns.map((column) => ({
		...column,
		group: { id: undefined, client: ['Заказ', 'Кто'], city: 'Заказ', sum: 'Заказ' }[column.id]
	}));
	const { rerender } = await render(example({ columns: grouped }));
	const layout = () => [...table().tHead?.rows ?? []]
		.map(({ cells }) => [...cells].map(({ textContent, colSpan, rowSpan }) => `${textContent} ${String(colSpan)}x${String(rowSpan)}`));

	expect(layout()).toEqual([
		['Id 1x3', 'Заказ 3x1'],
		['Кто 1x1', 'Город 1x2', 'Сумма 1x2'],
		['Клиент 1x1']
	]);
	expect(rect(head('Клиент')).left).toBeCloseTo(rect(firstRow().children[1]).left, 0);
	expect(getComputedStyle(head('Клиент')).borderLeftWidth).toBe('1px');
	expect(table().getAttribute('aria-rowcount')).toBe('8');
	expect(firstRow().getAttribute('aria-rowindex')).toBe('4');

	// закреплённая и обычная прокручиваются по-разному, общей ячейки у них нет
	await rerender(example({ columns: grouped, state: { pinned: { client: true } } }));
	expect(layout()[0]).toEqual(['Заказ 1x1', 'Id 1x3', 'Заказ 2x1']);
	await rerender(example({ columns: grouped, state: { pinned: { id: true, client: true } } }));
	expect(layout()[0]).toEqual(['Id 1x3', 'Заказ 1x1', 'Заказ 2x1']);

	// слева от нижней ячейки закреплённая стоит уровнем выше, вторая линия рядом с её границей не нужна
	await rerender(example({ columns: grouped, state: { pinned: { id: true } } }));
	expect([...table().tHead?.rows[1]?.cells ?? []].map((cell) => getComputedStyle(cell).borderLeftWidth)).toEqual(['0px', '1px', '1px']);

	// подзаголовки одинаковые, а группы разные
	const repeated = columns.map((column) => ({ ...column, group: [column.id === 'id' ? 'План' : 'Факт', 'Всего'] }));

	await rerender(example({ columns: repeated }));
	expect(layout().slice(0, 2)).toEqual([['План 1x1', 'Факт 3x1'], ['Всего 1x1', 'Всего 3x1']]);
});

test('GC-10: набор колонок меняется на ходу', async () => {
	const days = (count: number) => [
		...columns.slice(0, 2),
		...Array.from({ length: count }, (_, day) => ({ id: `day${String(day + 1)}`, title: String(day + 1), width: 40, cell: () => day }))
	];
	const state = { visible: { day2: false }, widths: { day3: 70 }, pinned: { client: true } };
	const { rerender } = await render(example({ width: 100, state, columns: days(3) }));

	expect(names()).toEqual(['Клиент', 'Id', '1', '3']);
	await rerender(example({ width: 100, state, columns: days(1) }));
	expect(names()).toEqual(['Клиент', 'Id', '1']);
	await rerender(example({ width: 100, state, columns: days(4) }));
	expect(names()).toEqual(['Клиент', 'Id', '1', '3', '4']);
	expect(widths()).toEqual([120, 60, 40, 70, 40]);
});

test('GC-11: ширину можно закрепить', async () => {
	await render(example({ columns: columns.map((column) => ({ ...column, resizable: column.id !== 'id' })) }));
	expect(handle('Id')).toBeNull();
	expect(handle('Клиент')).not.toBeNull();
});
