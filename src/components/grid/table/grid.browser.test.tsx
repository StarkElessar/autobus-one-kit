import '#styles/tokens.css';

import { type ComponentProps, type ReactNode, StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { Grid, type GridColumn, GridLine } from '../index';

interface Order {
	id: number;
	client: string;
	note?: string;
}

const createOrders = (count: number): Order[] => Array.from(
	{ length: count },
	(_, index) => ({ id: index + 1, client: `Клиент ${String(index + 1)}` })
);

const columns: Array<GridColumn<Order>> = [
	{ id: 'id', title: 'Id', width: 60, cell: ({ id }) => id },
	{ id: 'client', title: 'Клиент', cell: ({ client }) => client },
	{ id: 'note', title: 'Комментарий', width: 180, cell: ({ note }) => note }
];
const withTotals = columns.map((column) => column.id === 'id' ? { ...column, footer: 'Итого' } : column);

const grid = (props: Partial<ComponentProps<typeof Grid<Order>>> = {}) => (
	<StrictMode>
		<Grid aria-label='Заказы' columns={columns} rows={createOrders(1000)} getRowKey={({ id }) => id} height={300} {...props}/>
	</StrictMode>
);

const frame = (children: ReactNode, style: object = { inlineSize: 600 }) => <div data-testid='frame' style={style}>{children}</div>;

const table = () => page.getByRole('table').element() as HTMLTableElement;
const root = () => scroller().parentElement?.parentElement as HTMLElement;
const scroller = () => table().parentElement as HTMLElement;
const row = (name: string) => page.getByRole('row', { name: new RegExp(`^${name}( |$)`) });
const bodyRows = () => [...table().tBodies[0]?.querySelectorAll('tr[data-index]') ?? []];
const rect = (element: Element | null | undefined) => element?.getBoundingClientRect() ?? new DOMRect();
const widths = (part: HTMLTableSectionElement | null | undefined) =>
	[...part?.querySelector('tr:not([aria-hidden])')?.children ?? []].map((cell) => rect(cell).width);
const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};
const scrollTo = async (top: number) => {
	scroller().scrollTop = top;
	await frames();
};
/** Высоты строк уточняются по ходу, поэтому до конца доходим не сразу. */
const scrollToEnd = async () => {
	for (let step = 0; step < 5; step++) {
		await scrollTo(scroller().scrollHeight);
	}
};
const firstVisibleRow = () => {
	const top = rect(table().tHead).bottom;
	const bottom = rect(scroller()).bottom;

	return bodyRows()
		.filter((line) => {
			const box = rect(line);

			return box.bottom > top && box.top < bottom;
		})
		.sort((first, second) => rect(first).top - rect(second).top)[0];
};

beforeEach(() => {
	applyTheme('classic');
});

test('GT-1: отрисованы только видимые строки, прокрутка показывает остальные', async () => {
	await render(frame(grid()));
	expect(bodyRows().length).toBeGreaterThan(8);
	expect(bodyRows().length).toBeLessThan(30);
	expect(rect(bodyRows()[0]).top).toBeCloseTo(rect(table().tHead).bottom, 0);

	await scrollTo(31 * 500);
	await expect.element(row('501 Клиент 501')).toBeInViewport();
	expect(bodyRows().length).toBeLessThan(40);

	await scrollToEnd();
	await expect.element(row('1000 Клиент 1000')).toBeInViewport();
	expect(row('1 Клиент 1').query()).toBeNull();
});

test('GT-2: высота строки любая, последняя строка видна целиком', async () => {
	const orders = createOrders(200)
		.map((order) => order.id % 3 ? order : { ...order, note: 'Длинный комментарий, который не помещается в одну строку' });

	await render(frame(grid({ rows: orders, columns: withTotals })));
	expect(rect(row('3 Клиент 3').element()).height).toBeGreaterThan(rect(row('2 Клиент 2').element()).height);

	await scrollToEnd();
	expect(rect(row('200 Клиент 200').element()).bottom).toBeCloseTo(rect(table().tFoot).top, 0);
});

test('GT-2: высота последней строки не зависит от свободного места под ней', async () => {
	const rows = createOrders(9);
	const { rerender } = await render(frame(grid({ rows, columns: withTotals, height: 'content' })));
	const exact = rect(root()).height;
	const heights = new Set<number>();

	for (const height of [exact - 1, exact, exact + 1, exact + 2]) {
		await rerender(frame(grid({ rows, columns: withTotals, height })));
		await frames();
		heights.add(rect(bodyRows()[8]).height);
		expect(rect(table().tFoot).bottom).toBeCloseTo(rect(root()).bottom - 1, 0);
	}

	expect(heights.size).toBe(1);
});

test('GT-3: шапка и итоги остаются на месте, ширины колонок одинаковые', async () => {
	await render(frame(grid({ columns: withTotals.map((column) => ({ ...column, width: 300 })) })));
	scroller().scrollLeft = 120;
	await scrollTo(5000);

	expect(rect(table().tHead).top).toBeCloseTo(rect(scroller()).top, 0);
	expect(rect(table().tFoot).bottom).toBeCloseTo(rect(scroller()).top + scroller().clientHeight, 0);
	expect(widths(table().tHead)).toEqual(widths(table().tFoot));
	expect(rect(bodyRows()[0]?.children[1]).width).toBe(widths(table().tHead)[1]);
	expect(rect(bodyRows()[0]?.children[1]).left).toBe(rect(table().tHead?.querySelectorAll('th')[1]).left);
});

test('GT-4: свободное место делится пропорционально, нехватка даёт прокрутку вбок', async () => {
	const { rerender } = await render(frame(grid(), { inlineSize: 722 }));

	expect(scroller().scrollWidth).toBe(scroller().clientWidth);
	const [id = 0, client = 0, note = 0] = widths(table().tHead);

	expect(client / id).toBeCloseTo(2, 1);
	expect(note / id).toBeCloseTo(3, 1);

	// содержимое на ширину не влияет
	const wide = columns.map((column) => ({ ...column, cell: () => <div style={{ inlineSize: 200 }}>Картинка</div> }));

	await rerender(frame(grid({ columns: wide }), { inlineSize: 250 }));
	// новую ширину браузер сообщает гриду кадром позже
	await expect.poll(() => widths(table().tHead)).toEqual([60, 120, 180]);
	expect(scroller().scrollWidth).toBe(360);
});

test('GT-5: грид занимает остаток высоты, итоги у нижнего края', async () => {
	const layout = (filterHeight: number, rows: Order[], frameHeight = 700) => frame(
		<>
			<div style={{ blockSize: filterHeight, flex: 'none' }}/>
			{grid({ height: undefined, rows, columns: withTotals })}
		</>,
		{ blockSize: frameHeight, display: 'flex', flexDirection: 'column' }
	);
	const { rerender } = await render(layout(100, createOrders(1000)));

	expect(rect(root()).height).toBe(600);

	// итоги появились позже: место под них учтено
	const few = (total: ReactNode) => frame(
		grid({ rows: createOrders(3), columns: columns.map((column) => ({ ...column, footer: total })) })
	);

	await rerender(few(undefined));
	await frames();
	await rerender(few('Итого'));
	await frames();
	expect(scroller().scrollHeight).toBe(scroller().clientHeight);

	await rerender(layout(200, createOrders(3)));
	await frames();
	expect(rect(root()).height).toBe(500);
	expect(rect(table().tFoot).bottom).toBeCloseTo(rect(root()).bottom - 1, 0);
	expect(scroller().scrollHeight).toBe(scroller().clientHeight);

	await rerender(layout(200, createOrders(3), 350));
	expect(rect(root()).height).toBe(300);

	// обычный блок с малой высотой
	await rerender(frame(grid({ height: 'fill' }), { blockSize: 200 }));
	expect(rect(root()).height).toBe(300);

	// места под высоту никто не дал: рисуется не больше экрана
	await rerender(frame(grid({ height: 'fill' })));
	await frames();
	expect(rect(root()).height).toBeLessThanOrEqual(innerHeight);
	expect(bodyRows().length).toBeLessThan(80);
});

test('GT-6: высота числом и по содержимому', async () => {
	const { rerender } = await render(frame(grid({ height: 240, rows: createOrders(2) })));

	expect(rect(root()).height).toBe(240);

	await rerender(frame(grid({ height: 'content', rows: createOrders(2) })));
	expect(rect(root()).height).toBeLessThan(110);
	expect(scroller().scrollHeight).toBe(scroller().clientHeight);

	await rerender(frame(grid({ height: 'content', maxHeight: 200 })));
	await frames();
	expect(rect(root()).height).toBe(200);

	await rerender(frame(grid({ height: 'content' })));
	await frames();
	expect(rect(root()).height).toBe(innerHeight);
	expect(bodyRows().length).toBeLessThan(80);
});

test('GT-7: без строк остаются шапка и итоги', async () => {
	const { rerender } = await render(frame(grid({ rows: [], columns: withTotals })));
	const edges = () => rect(table().tHead).height + rect(table().tFoot).height + 2;

	expect(rect(root()).height).toBeCloseTo(edges(), 0);

	await rerender(frame(grid({ rows: [], keepEmptyBody: true })));
	expect(rect(root()).height).toBe(300);

	const fill = (props: object) => frame(
		grid({ rows: [], height: 'fill', ...props }),
		{ blockSize: 500, display: 'flex', flexDirection: 'column' }
	);

	await rerender(fill({}));
	expect(rect(root()).height).toBe(500);
	await rerender(frame(grid({ rows: [], height: 'content', keepEmptyBody: true })));
	expect(rect(root()).height).toBeGreaterThan(100);
	await rerender(fill({ keepEmptyBody: false }));
	expect(rect(root()).height).toBeLessThan(50);
});

test('GT-8: во время загрузки прежние строки под слоем', async () => {
	const onClick = vi.fn();
	const clickable = columns.map((column) => column.id === 'client'
		? { ...column, cell: ({ client }: Order) => <button type='button' onClick={onClick}>{client}</button> }
		: column);
	const { rerender } = await render(frame(grid({ rows: [], loading: true, height: 'content' })));

	expect(rect(root()).height).toBeGreaterThan(120);
	await expect.element(page.getByRole('status', { name: 'Загрузка…' })).toBeInTheDocument();
	await expect.element(page.getByRole('table')).toHaveAttribute('aria-busy', 'true');

	await rerender(frame(grid({ rows: [], loading: true })));
	expect(rect(root()).height).toBe(300);

	const orders = createOrders(5);

	await rerender(frame(grid({ rows: orders, columns: clickable })));
	expect(page.getByRole('status').query()).toBeNull();

	(page.getByRole('button', { name: 'Клиент 3' }).element() as HTMLElement).focus();
	await rerender(frame(grid({ rows: [], columns: clickable, loading: true })));
	expect(bodyRows()).toHaveLength(5);
	const { left, top } = rect(page.getByRole('button', { name: 'Клиент 2' }).element());

	expect(document.elementFromPoint(left + 2, top + 2)?.closest('button')).toBeNull();

	// с клавиатуры тоже, а после загрузки фокус снова на месте
	await frames();
	await userEvent.keyboard('{Enter}');
	expect(onClick).not.toHaveBeenCalled();
	await rerender(frame(grid({ rows: orders, columns: clickable })));
	await expect.element(page.getByRole('button', { name: 'Клиент 3' })).toHaveFocus();

	// фокус ушёл в другое место: забирать его нельзя
	const search = document.createElement('input');

	document.body.append(search);
	await rerender(frame(grid({ rows: orders, columns: clickable, loading: true })));
	search.focus();
	await rerender(frame(grid({ rows: orders, columns: clickable })));
	expect(document.activeElement).toBe(search);
	search.remove();

	await rerender(frame(grid({ rows: [], columns: clickable })));
	expect(bodyRows()).toHaveLength(0);
});

test('GT-13: полоска загрузки не закрывает строки', async () => {
	const onClick = vi.fn();
	const clickable = [
		{ id: 'client', width: 700, cell: ({ client }: Order) => <button type='button' onClick={onClick}>{client}</button> }
	];
	const view = (props: Partial<ComponentProps<typeof Grid<Order>>>) => frame(grid({ columns: clickable, loadingView: 'bar', ...props }));
	const { rerender } = await render(view({}));
	const button = page.getByRole('button', { name: 'Клиент 2', exact: true });
	const { top } = rect(button.element());

	(button.element() as HTMLElement).focus();
	await rerender(view({ rows: [], loading: true }));

	const status = page.getByRole('status', { name: 'Загрузка…' });
	const isOnTopEdge = () => {
		const bar = rect(status.element());

		return bar.left === rect(scroller()).left && bar.right === rect(scroller()).right && bar.top === rect(scroller()).top;
	};

	expect(isOnTopEdge()).toBe(true);
	expect(rect(status.element()).height).toBeLessThan(5);
	expect(rect(button.element()).top).toBe(top);
	await expect.element(page.getByRole('table')).toHaveAttribute('aria-busy', 'true');
	await expect.element(button).toHaveFocus();
	await userEvent.click(button);
	expect(onClick).toHaveBeenCalledOnce();

	// фокус убрали во время загрузки: возвращать его нельзя
	(button.element() as HTMLElement).blur();
	await rerender(view({}));
	await expect.element(button).not.toHaveFocus();
	await rerender(view({ loading: true }));

	// полоска не мешает нажать на шапку под ней
	const { left } = rect(scroller());

	expect(document.elementFromPoint(left + 5, rect(scroller()).top + 1)?.closest('th')).not.toBeNull();

	scroller().scrollTo({ top: 500, left: 100 });
	await frames();
	expect(isOnTopEdge()).toBe(true);

	await rerender(view({}));
	expect(status.query()).toBeNull();

	// первая загрузка: тело не схлопывается
	await rerender(view({ rows: [], height: 'content' }));
	expect(rect(root()).height).toBeLessThan(50);
	await rerender(view({ rows: [], height: 'content', loading: true }));
	expect(rect(root()).height).toBeGreaterThan(120);
});

test('GT-9: перерисовывается только изменившаяся строка', async () => {
	const draw = vi.fn();
	const counted: typeof columns = [{
		id: 'id', cell: ({ id }) => {
			draw(id);

			return id;
		}
	}];
	const orders = createOrders(50);
	const view = (rows: Order[], title: string) => (
		<Grid title={title} columns={counted} rows={rows} getRowKey={({ id }) => id} height={300}/>
	);
	const { rerender } = await render(view(orders, 'Первый'));

	await frames();
	draw.mockClear();
	await rerender(view([...orders], 'Второй'));
	expect(draw).not.toHaveBeenCalled();

	await rerender(view(orders.map((order) => order.id === 2 ? { ...order } : order), 'Второй'));
	expect(draw.mock.calls).toEqual([[2]]);
});

test('GT-10: строк стало меньше, чем прокручено', async () => {
	const { rerender } = await render(frame(grid()));

	await scrollToEnd();
	await rerender(frame(grid({ rows: createOrders(20) })));
	await frames();
	await expect.element(row('20 Клиент 20')).toBeInViewport();
});

test('GT-11: скринридер знает число строк и место каждой', async () => {
	const { rerender } = await render(frame(grid({ columns: withTotals })));

	expect(table().getAttribute('aria-rowcount')).toBe('1002');
	expect(table().tFoot?.rows[0]?.getAttribute('aria-rowindex')).toBe('1002');
	await rerender(frame(grid()));
	expect(table().getAttribute('aria-rowcount')).toBe('1001');
	expect(table().tHead?.rows[0]?.getAttribute('aria-rowindex')).toBe('1');

	await scrollTo(31 * 300);
	expect(row('301 Клиент 301').element().getAttribute('aria-rowindex')).toBe('302');
});

test('GT-12: спрятанный и снова показанный грид не теряет строки', async () => {
	const { rerender } = await render(frame(grid(), {}));
	const { scrollHeight } = scroller();

	await rerender(frame(grid(), { display: 'none' }));
	await frames();
	await rerender(frame(grid(), {}));
	await frames();
	expect(scroller().scrollHeight).toBeCloseTo(scrollHeight, -1);
	await expect.element(row('1 Клиент 1')).toBeInViewport();
	await userEvent.hover(row('2 Клиент 2'));
});

test('GT-14: атрибуты строки перерисовывают только её', async () => {
	const draw = vi.fn();
	const counted: typeof columns = columns.map((column) => column.id === 'id' ? {
		...column,
		cell: ({ id }) => {
			draw(id);

			return id;
		}
	} : column);
	const orders = createOrders(50);
	const view = (picked: number) => (
		<Grid
			columns={counted}
			rows={orders}
			getRowKey={({ id }) => id}
			height={300}
			features={[
				{ getRowAttributes: ({ id }) => ({ 'data-picked': id === picked || undefined, className: 'one' }) },
				{ getRowAttributes: () => ({ className: 'two' }) }
			]}
		/>
	);
	const { rerender } = await render(view(2));

	await frames();
	draw.mockClear();
	await rerender(view(3));
	expect(draw.mock.calls).toEqual([[2], [3]]);
	expect(row('1 Клиент 1').element().getAttribute('data-picked')).toBeNull();
	expect(row('2 Клиент 2').element().getAttribute('data-picked')).toBeNull();
	expect(row('3 Клиент 3').element().getAttribute('data-picked')).toBe('true');
	expect(row('3 Клиент 3').element().classList.contains('one')).toBe(true);
	expect(row('3 Клиент 3').element().classList.contains('two')).toBe(true);

	draw.mockClear();
	await rerender(view(3));
	expect(draw).not.toHaveBeenCalled();
});

test('GT-15: клик, двойной и правый клик отдают строку и колонку', async () => {
	const onRowClick = vi.fn();
	const onRowDoubleClick = vi.fn();
	const onRowContextMenu = vi.fn();
	const onRowPointerDown = vi.fn();
	const orders = createOrders(50);
	const features = [{ onRowClick, onRowDoubleClick, onRowContextMenu, onRowPointerDown }];

	await render(frame(grid({ rows: orders, features })));
	const cell = row('2 Клиент 2').element().querySelectorAll('td')[1] as HTMLElement;

	await userEvent.click(cell);
	expect(onRowClick).toHaveBeenCalledWith(orders[1], expect.objectContaining({ id: 'client' }), expect.anything(), orders);
	expect(onRowPointerDown).toHaveBeenCalledWith(orders[1], expect.objectContaining({ id: 'client' }), expect.anything(), orders);

	onRowClick.mockClear();
	onRowDoubleClick.mockClear();
	onRowContextMenu.mockClear();
	onRowPointerDown.mockClear();

	await userEvent.dblClick(cell);
	expect(onRowDoubleClick).toHaveBeenCalledWith(orders[1], expect.objectContaining({ id: 'client' }), expect.anything(), orders);

	onRowClick.mockClear();
	onRowDoubleClick.mockClear();
	onRowContextMenu.mockClear();
	onRowPointerDown.mockClear();

	await userEvent.click(cell, { button: 'right' });
	expect(onRowContextMenu).toHaveBeenCalledWith(orders[1], expect.objectContaining({ id: 'client' }), expect.anything(), orders);
});

test('GT-15: ссылки, кнопки и поля нажимаются сами по себе', async () => {
	const onRowClick = vi.fn();
	const onRowDoubleClick = vi.fn();
	const onRowContextMenu = vi.fn();
	const onRowPointerDown = vi.fn();
	const controlsColumns: Array<GridColumn<Order>> = [{
		id: 'client',
		title: 'Клиент',
		width: 400,
		cell: () => (
			<>
				<a href='#'>Ссылка</a>
				<button type='button'>Кнопка</button>
				<input aria-label='Поле'/>
			</>
		)
	}];

	await render(frame(grid({
		rows: createOrders(1),
		columns: controlsColumns,
		features: [{ onRowClick, onRowDoubleClick, onRowContextMenu, onRowPointerDown }]
	})));
	const controls = [
		page.getByRole('link', { name: 'Ссылка' }),
		page.getByRole('button', { name: 'Кнопка' }),
		page.getByRole('textbox', { name: 'Поле' })
	];

	for (const control of controls) {
		await userEvent.click(control);
		await userEvent.dblClick(control);
		expect(onRowClick).not.toHaveBeenCalled();
		expect(onRowDoubleClick).not.toHaveBeenCalled();
		expect(onRowPointerDown).not.toHaveBeenCalled();

		await userEvent.click(control, { button: 'right' });
		expect(onRowContextMenu).toHaveBeenCalledOnce();

		onRowClick.mockClear();
		onRowDoubleClick.mockClear();
		onRowContextMenu.mockClear();
		onRowPointerDown.mockClear();
	}
});

test('GT-15: заголовок группы не строка данных', async () => {
	const onRowClick = vi.fn();
	const orders = createOrders(10);

	await render(frame(grid({
		rows: orders,
		features: [{
			onRowClick,
			lines: (items) => [
				new GridLine<Order>('group', (groupColumns) => <td colSpan={groupColumns.length}>Группа</td>),
				...items
			]
		}]
	})));

	const groupCell = bodyRows()[0]?.querySelector('td') as HTMLElement;

	await userEvent.click(groupCell);
	expect(onRowClick).not.toHaveBeenCalled();

	const clientCell = bodyRows()[1]?.querySelectorAll('td')[1] as HTMLElement;

	await userEvent.click(clientCell);
	expect(onRowClick).toHaveBeenCalledOnce();
	expect(onRowClick).toHaveBeenCalledWith(
		orders[0],
		expect.objectContaining({ id: 'client' }),
		expect.anything(),
		[expect.any(GridLine), ...orders]
	);
});

test('GT-15: грид внутри ячейки отвечает за себя сам', async () => {
	const onOuterClick = vi.fn();
	const onInnerClick = vi.fn();
	const innerRows = createOrders(2);
	const innerColumns: Array<GridColumn<Order>> = [
		{ id: 'client', title: 'Клиент', width: 200, cell: ({ client }) => client }
	];
	const nestedColumns: typeof columns = columns.map((column) => column.id === 'client'
		? {
			...column,
			width: 300,
			cell: () => (
				<Grid
					aria-label='Внутренний'
					columns={innerColumns}
					rows={innerRows}
					getRowKey={({ id }) => id}
					height={120}
					features={[{ onRowClick: onInnerClick }]}
				/>
			)
		}
		: column);

	await render(frame(grid({
		rows: createOrders(5),
		columns: nestedColumns,
		features: [{ onRowClick: onOuterClick }]
	})));

	const outerTable = document.querySelector('table') as HTMLTableElement;
	const innerTable = outerTable.querySelector('table') as HTMLTableElement;
	const innerCell = innerTable.querySelector('tr[data-index]')?.querySelectorAll('td')[0] as HTMLElement;

	await userEvent.click(innerCell);
	expect(onInnerClick).toHaveBeenCalledOnce();
	expect(onInnerClick).toHaveBeenCalledWith(
		innerRows[0],
		expect.objectContaining({ id: 'client' }),
		expect.anything(),
		expect.anything()
	);
	expect(onOuterClick).not.toHaveBeenCalled();
});

test('GT-15: шапка, итог, низ и строка грида в ячейке не клик внешней строки', async () => {
	const onRowClick = vi.fn();
	const onRowContextMenu = vi.fn();
	const innerRows = createOrders(1);
	const innerColumns: Array<GridColumn<Order>> = [
		{ id: 'client', title: 'Клиент', width: 200, cell: ({ client }) => client, footer: 'Итого' }
	];
	const nestedColumns: Array<GridColumn<Order>> = columns.map((column) => column.id === 'client'
		? {
			...column,
			width: 320,
			cell: () => (
				<Grid
					aria-label='Внутренний'
					columns={innerColumns}
					rows={innerRows}
					getRowKey={({ id }) => id}
					height='content'
					bottom={<div>Нижняя полоса</div>}
				/>
			)
		}
		: column);

	await render(frame(grid({
		rows: createOrders(3),
		columns: nestedColumns,
		features: [{ onRowClick, onRowContextMenu }]
	})));
	const inner = page.getByRole('table', { name: 'Внутренний' }).first().element() as HTMLTableElement;
	const targets = [
		inner.querySelector('thead th') as HTMLElement,
		inner.querySelector('tfoot td') as HTMLElement,
		page.getByText('Нижняя полоса').first().element(),
		inner.querySelector('tbody tr[data-index] td') as HTMLElement
	];

	for (const target of targets) {
		await userEvent.click(target);
		await userEvent.click(target, { button: 'right' });
	}

	expect(onRowClick).not.toHaveBeenCalled();
	expect(onRowContextMenu).not.toHaveBeenCalled();
});

test('GT-15: обычная таблица в ячейке клик отдаёт строке', async () => {
	const onRowClick = vi.fn();
	const tableColumns: Array<GridColumn<Order>> = columns.map((column) => column.id === 'client'
		? {
			...column,
			cell: () => (
				<table>
					<tbody>
						<tr>
							<td>Ячейка таблицы</td>
						</tr>
					</tbody>
				</table>
			)
		}
		: column);
	const orders = createOrders(1);

	await render(frame(grid({ rows: orders, columns: tableColumns, features: [{ onRowClick }] })));
	await userEvent.click(page.getByText('Ячейка таблицы'));

	expect(onRowClick).toHaveBeenCalledOnce();
	expect(onRowClick).toHaveBeenCalledWith(orders[0], expect.objectContaining({ id: 'client' }), expect.anything(), orders);
});

test('GT-15: после прокрутки отдаётся нужная строка', async () => {
	const onRowClick = vi.fn();
	const orders = createOrders(1000);

	await render(frame(grid({ rows: orders, features: [{ onRowClick }] })));
	await scrollTo(31 * 499);
	const cell = row('500 Клиент 500').element().querySelectorAll('td')[1] as HTMLElement;

	await userEvent.click(cell);
	expect(onRowClick).toHaveBeenCalledOnce();
	expect(onRowClick).toHaveBeenCalledWith(orders[499], expect.objectContaining({ id: 'client' }), expect.anything(), orders);
});

test('GT-15: клик в открытой панели popover внутри ячейки не клик по строке', async () => {
	const onRowClick = vi.fn();
	const popoverColumns: Array<GridColumn<Order>> = columns.map((column) => column.id === 'client'
		? {
			...column,
			cell: () => (
				<div popover='manual'>
					<span>Содержимое панели</span>
				</div>
			)
		}
		: column);

	await render(frame(grid({
		rows: createOrders(1),
		columns: popoverColumns,
		features: [{ onRowClick }]
	})));
	const panel = document.querySelector('[popover]') as HTMLElement;

	panel.showPopover();
	await userEvent.click(page.getByText('Содержимое панели'));
	expect(onRowClick).not.toHaveBeenCalled();
	panel.hidePopover();
});

test('GT-15: отменённый содержимым клик не отдаётся строке', async () => {
	const onRowClick = vi.fn();
	const cancelColumns: Array<GridColumn<Order>> = columns.map((column) => column.id === 'client'
		? {
			...column,
			cell: () => (
				<span
					onClick={(event) => {
						event.preventDefault();
					}}
				>
					Содержимое
				</span>
			)
		}
		: column);

	await render(frame(grid({
		rows: createOrders(1),
		columns: cancelColumns,
		features: [{ onRowClick }]
	})));

	await userEvent.click(page.getByText('Содержимое'));
	expect(onRowClick).not.toHaveBeenCalled();
});

test('GT-16: строка с keepRow остаётся в разметке, видимые строки и высота прокрутки на месте, без keepRow строка пропадает', async () => {
	const orders = createOrders(500);
	const view = (keep?: number) => frame(grid({
		rows: orders,
		features: keep === undefined ? [] : [{ keepRow: keep }]
	}));
	const { rerender } = await render(view());
	const positions = [0, 31 * 120, 31 * 350];
	const measure = async (keep: number | undefined, top: number) => {
		await rerender(view(keep));
		await scrollTo(top);
		const first = firstVisibleRow();

		return {
			index: first ? Number((first as HTMLTableRowElement).dataset['index']) : -1,
			top: rect(first).top,
			scrollHeight: scroller().scrollHeight,
			scrollTop: scroller().scrollTop,
			kept: table().querySelector('tbody tr[data-index="0"]') !== null
		};
	};
	const baselines = new Map<number, Awaited<ReturnType<typeof measure>>>();

	for (const top of positions) {
		baselines.set(top, await measure(undefined, top));
	}

	for (const top of positions) {
		const baseline = baselines.get(top);
		const kept = await measure(1, top);

		expect(kept.kept).toBe(true);
		expect(kept.index).toBe(baseline?.index);
		expect(Math.abs(kept.top - (baseline?.top ?? 0))).toBeLessThanOrEqual(1);
		expect(Math.abs(kept.scrollHeight - (baseline?.scrollHeight ?? 0))).toBeLessThanOrEqual(1);
		expect(kept.scrollTop).toBe(baseline?.scrollTop);
		expect(table().querySelector('tbody tr[data-index="0"]')?.textContent).toContain('Клиент 1');
	}

	const up = await measure(1, 31 * 120);
	const upBaseline = baselines.get(31 * 120);

	expect(up.index).toBe(upBaseline?.index);
	expect(Math.abs(up.top - (upBaseline?.top ?? 0))).toBeLessThanOrEqual(1);
	expect(up.kept).toBe(true);

	const down = await measure(1, 31 * 350);
	const downBaseline = baselines.get(31 * 350);

	expect(down.index).toBe(downBaseline?.index);
	expect(Math.abs(down.top - (downBaseline?.top ?? 0))).toBeLessThanOrEqual(1);
	expect(down.kept).toBe(true);

	const removed = await measure(undefined, 31 * 350);

	expect(removed.kept).toBe(false);
	expect(row('1 Клиент 1').query()).toBeNull();
});
