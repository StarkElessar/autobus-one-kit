import '#styles/tokens.css';

import { StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import {
	Grid,
	type GridColumn,
	type GridGroupingOptions,
	type GridQuery,
	type GridSort,
	type GridTotals,
	useGridColumns,
	useGridGrouping,
	useGridSorting,
	useGridTotals
} from '../index';

interface Order {
	id: number;
	city: string | null;
	client: string;
	sum: number;
}

// города вперемешку: сервер мог их не отсортировать
const rows: Order[] = [
	{ id: 1, city: 'Минск', client: 'Анна', sum: 10 },
	{ id: 2, city: 'Казань', client: 'Борис', sum: 20 },
	{ id: 3, city: 'Минск', client: 'Борис', sum: 30 },
	{ id: 4, city: 'Минск', client: 'Анна', sum: 40 },
	{ id: 5, city: null, client: 'Анна', sum: 50 }
];

const drawn = vi.fn();
const onQueryChange = vi.fn<(query: GridQuery) => void>();

const columns: Array<GridColumn<Order>> = [
	{
		id: 'id', title: 'Id', width: 60, cell: ({ id }) => {
			drawn(id);

			return id;
		}
	},
	{ id: 'client', title: 'Клиент', cell: ({ client }) => client, groupValue: ({ client }) => client },
	{
		id: 'city',
		title: 'Город',
		cell: ({ city }) => city,
		groupValue: ({ city }) => city,
		groupTitle: ({ city }) => city === null ? 'Не указан' : <b>{city}</b>
	},
	{ id: 'sum', title: 'Сумма', cell: ({ sum }) => sum, total: (sum) => `${String(sum)} ₽` }
];

const byCity: GridSort = { columnId: 'city', direction: 'asc' };
const byClient: GridSort = { columnId: 'client', direction: 'asc' };

interface ExampleProps extends Pick<GridGroupingOptions<Order, GridQuery>, 'getGroupInfo' | 'manual'> {
	groups?: readonly GridSort[];
	given?: readonly Order[];
	width?: number;
	height?: number;
	pinned?: Record<string, boolean>;
	visible?: Record<string, boolean>;
	totals?: GridTotals | null;
	loading?: boolean;
}

function Example({
	groups,
	given = rows,
	width = 600,
	height = 500,
	pinned,
	visible,
	totals,
	loading,
	...options
}: ExampleProps) {
	const [query, setQuery] = useState<GridQuery>({ page: 3, pageSize: 20, groups });
	const change = (next: GridQuery) => {
		onQueryChange(next);
		setQuery(next);
	};
	const gridColumns = useGridColumns<Order>({ state: { pinned, visible } });
	const sorting = useGridSorting<Order>({ query, onQueryChange: change });
	const grouping = useGridGrouping<Order>({ query, onQueryChange: change, ...options });
	const total = useGridTotals<Order>(totals && { ...totals });

	return (
		<div style={{ inlineSize: width + 2 }}>
			<Grid
				columns={columns}
				rows={given}
				getRowKey={({ id }) => id}
				height={height}
				loading={loading}
				features={[gridColumns, sorting, grouping, total]}
			/>
			<button
				type='button'
				onClick={() => {
					setQuery({ ...query, groups: [] });
				}}
			>
				Сбросить
			</button>
		</div>
	);
}

const example = (props: ExampleProps = {}) => <StrictMode><Example {...props}/></StrictMode>;

const table = () => page.getByRole('table').element() as HTMLTableElement;
const scroller = () => table().parentElement as HTMLElement;
const lines = () => [...table().querySelectorAll('tbody tr[data-index]')].map((line) => line.textContent);
const bar = () => page.getByRole('group', { name: 'Группировка' });
const chips = () => [...bar().element().querySelectorAll('[data-group]')].map(({ textContent }) => textContent);
const button = (name: string) => page.getByRole('button', { name, exact: true });
const level = (name: string) => bar().getByRole('button', { name, exact: true });
const toggle = (index: number) => page.getByRole('button', { name: /^(Свернуть|Раскрыть) группу$/ }).nth(index);
const isDisabled = (name: string) => level(name).element().getAttribute('aria-disabled') === 'true';
const rect = (element: Element | null | undefined) => element?.getBoundingClientRect() ?? new DOMRect();
const center = (element: Element) => {
	const { left, top, width, height } = rect(element);

	return { clientX: left + width / 2, clientY: top + height / 2 };
};
const fire = (target: EventTarget, type: string, init: PointerEventInit = {}) =>
	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		button: 0,
		buttons: 1,
		pointerType: 'mouse',
		...init
	}));
const ghost = () => document.querySelector('[popover="manual"]:popover-open');
const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

/** Тянет название колонки или группу к точке, кнопку мыши не отпускает. */
const drag = async (from: Element, to: { clientX: number; clientY: number }) => {
	const start = center(from);

	fire(from, 'pointerdown', start);
	fire(window, 'pointermove', { clientX: start.clientX + 4, clientY: start.clientY });
	fire(window, 'pointermove', to);
	await frames();
};
const drop = async (from: Element) => {
	fire(window, 'pointerup');
	// браузер шлёт клик и после перетаскивания, если отпустили над тем же элементом
	from.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();
};

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('GG-1: строки собираются в группы, уровней несколько', async () => {
	await render(example({ groups: [byCity, byClient] }));

	expect(lines()).toEqual([
		'Минск всего: 3',
		'Анна всего: 2', '1АннаМинск10', '4АннаМинск40',
		'Борис всего: 1', '3БорисМинск30',
		'Казань всего: 1',
		'Борис всего: 1', '2БорисКазань20',
		'Не указан всего: 1',
		'Анна всего: 1', '5Анна50'
	]);
});

test('GG-1: по колонке без groupValue и по чужой группы не строятся', async () => {
	await render(example({ groups: [{ columnId: 'id', direction: 'asc' }, { columnId: 'old', direction: 'asc' }] }));

	expect(lines()).toHaveLength(5);
	expect(table().querySelectorAll('col')).toHaveLength(4);
});

test('GG-1: по скрытой колонке группировать можно', async () => {
	await render(example({ groups: [byCity], visible: { city: false } }));
	expect(lines()[0]).toBe('Минск всего: 3');
	expect(chips()).toEqual(['Город']);
});

test('GG-2: число строк и итоги даёт страница', async () => {
	await render(example({
		groups: [byCity, byClient],
		getGroupInfo: ({ values, level: depth }) => {
			if (values[0] !== 'Минск') {
				return undefined;
			}

			return depth ? { totals: {} } : { count: 120, totals: { sum: 700 } };
		}
	}));

	expect(lines().slice(0, 9)).toEqual([
		'Минск всего: 120',
		'Анна всего: 2', '1АннаМинск10', '4АннаМинск40', '0 ₽',
		'Борис всего: 1', '3БорисМинск30', '0 ₽',
		'700 ₽'
	]);
	expect(lines()[9]).toBe('Казань всего: 1');

	// у свёрнутой группы итог остаётся
	await toggle(0).click();
	expect(lines().slice(0, 3)).toEqual(['Минск всего: 120', '700 ₽', 'Казань всего: 1']);
});

test('GG-3: итоги стоят под своей колонкой', async () => {
	await render(example({ groups: [byCity, byClient], getGroupInfo: () => ({ totals: { sum: 700 } }) }));
	const cells = [...table().querySelectorAll('td')].filter(({ textContent }) => textContent === '700 ₽');
	const { left, right } = rect(page.getByRole('columnheader', { name: 'Сумма' }).element());

	expect(cells.length).toBeGreaterThan(4);

	for (const cell of cells) {
		expect(rect(cell).left).toBeCloseTo(left, 0);
		expect(rect(cell).right).toBeCloseTo(right, 0);
	}
});

test('GG-4: стрелка сворачивает и раскрывает группу', async () => {
	await render(example({ groups: [byCity] }));

	// ниже последней группы ничего нет: ни одна строка не перерисована
	drawn.mockClear();
	await toggle(2).click();
	expect(lines()[lines().length - 1]).toBe('Не указан всего: 1');
	expect(drawn).not.toHaveBeenCalled();
	await toggle(2).click();

	await expect.element(toggle(0)).toHaveAttribute('aria-expanded', 'true');
	await toggle(0).click();
	await expect.element(toggle(0)).toHaveAttribute('aria-expanded', 'false');
	expect(lines().slice(0, 3)).toEqual(['Минск всего: 3', 'Казань всего: 1', '2БорисКазань20']);

	// фокус на месте, дальше можно клавиатурой
	await userEvent.keyboard('{Enter}');
	expect(lines()).toHaveLength(8);
	expect(onQueryChange).not.toHaveBeenCalled();
});

test('GG-5: свёрнутая группа остаётся свёрнутой после обновления', async () => {
	const { rerender } = await render(example({ groups: [byCity] }));

	await toggle(0).click();
	await rerender(example({ groups: [byCity], given: [], loading: true }));
	await rerender(example({ groups: [byCity], given: [{ id: 9, city: 'Казань', client: 'Вера', sum: 1 }] }));
	expect(lines()).toHaveLength(2);
	await rerender(example({ groups: [byCity], given: rows.map((row) => ({ ...row })) }));
	expect(lines().slice(0, 2)).toEqual(['Минск всего: 3', 'Казань всего: 1']);
});

test('GG-6: кнопки сворачивают и раскрывают уровни', async () => {
	await render(example({ groups: [byCity, byClient] }));
	expect([isDisabled('Свернуть уровень'), isDisabled('Раскрыть уровень'), isDisabled('Раскрыть всё')]).toEqual([false, true, true]);

	await level('Свернуть уровень').click();
	expect(lines()).toHaveLength(7);
	await level('Свернуть уровень').click();
	expect(lines()).toHaveLength(3);
	expect([isDisabled('Свернуть уровень'), isDisabled('Свернуть всё')]).toEqual([true, true]);

	// недоступная кнопка остаётся в фокусе и ничего не делает
	await expect.element(level('Свернуть уровень')).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	expect(lines()).toHaveLength(3);

	await level('Раскрыть уровень').click();
	expect(lines()).toHaveLength(7);
	await level('Раскрыть всё').click();
	expect(lines()).toHaveLength(12);

	// свернуто всё, и вложенные тоже
	await level('Свернуть всё').click();
	expect(lines()).toHaveLength(3);
	await toggle(0).click();
	expect(lines().slice(0, 3)).toEqual(['Минск всего: 3', 'Анна всего: 2', 'Борис всего: 1']);

	// одна вложенная раскрыта: сворачивается она, а не верхняя
	await toggle(1).click();
	await level('Свернуть уровень').click();
	expect(lines()).toHaveLength(5);
});

test('GG-6: без групп кнопкам делать нечего', async () => {
	await render(example());
	expect(['Свернуть уровень', 'Свернуть всё', 'Раскрыть уровень', 'Раскрыть всё'].map(isDisabled)).toEqual([true, true, true, true]);
	expect(bar().element().textContent).toContain('Перетащите сюда название столбца');
});

test('GG-9: название колонки перетаскивают на полосу', async () => {
	await render(example({ groups: [byCity] }));
	const header = button('Клиент').element();
	const chip = bar().element().querySelector('[data-group]') as Element;

	// чуть сдвинули: это ещё клик
	fire(header, 'pointerdown', center(header));
	fire(window, 'pointermove', { clientX: center(header).clientX + 3, clientY: center(header).clientY });
	await frames();
	expect(ghost()).toBeNull();
	fire(window, 'pointerup');

	await drag(header, { clientX: 5000, clientY: 5000 });
	expect(ghost()?.textContent).toBe('Клиент');
	await drop(header);
	expect(ghost()).toBeNull();
	expect(onQueryChange).not.toHaveBeenCalled();

	// левее середины: новая группа встаёт перед прежней
	await drag(header, { clientX: rect(chip).left + 2, clientY: center(chip).clientY });
	expect(chip.hasAttribute('data-drop')).toBe(true);
	await drop(header);
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({ page: 1, pageSize: 20, groups: [byClient, byCity] });
	expect(chips()).toEqual(['Клиент', 'Город']);
	expect(lines()[0]).toBe('Анна всего: 3');

	// уже сгруппирована и стоит последней: ничего не изменилось
	const city = button('Город').last().element();

	await drag(city, { clientX: rect(bar().element()).left + 300, clientY: center(chip).clientY });
	await drop(city);
	expect(onQueryChange).toHaveBeenCalledOnce();
});

test('GG-7: Esc отменяет перетаскивание, сортировка не меняется', async () => {
	const onKeyDown = vi.fn();

	window.addEventListener('keydown', onKeyDown);
	await render(example());
	const header = button('Клиент').element();

	await drag(header, center(bar().element()));
	expect(ghost()).not.toBeNull();
	await userEvent.keyboard('{Escape}');
	expect(ghost()).toBeNull();
	expect(onKeyDown).not.toHaveBeenCalled();
	fire(window, 'pointermove', center(bar().element()));
	await drop(header);
	expect(onQueryChange).not.toHaveBeenCalled();

	// клик после этого снова клик
	await frames();
	await button('Клиент').click();
	expect(onQueryChange).toHaveBeenCalledOnce();
	window.removeEventListener('keydown', onKeyDown);
});

test('GG-7: нельзя тащить колонку без groupValue и за край ширины', async () => {
	await render(example());
	const target = center(bar().element());

	for (const [element, init] of [
		[button('Сумма').element(), {}],
		[button('Клиент').element(), { button: 2 }]
	] as const) {
		fire(element, 'pointerdown', { ...center(element), ...init });
		fire(window, 'pointermove', target);
		await frames();
		expect(ghost()).toBeNull();
		fire(window, 'pointerup');
	}

	const handle = page.getByRole('columnheader', { name: 'Клиент' }).element().querySelector('[aria-hidden]') as HTMLElement;

	handle.setPointerCapture = vi.fn();
	fire(handle, 'pointerdown', center(handle));
	fire(window, 'pointermove', target);
	await frames();
	expect(ghost()).toBeNull();
	fire(handle, 'lostpointercapture');
	expect(onQueryChange).not.toHaveBeenCalled();
});

const finger = { pointerType: 'touch', pointerId: 5, isPrimary: true };
const touchMove = (target: Element) => {
	const event = new Event('touchmove', { bubbles: true, cancelable: true });

	target.dispatchEvent(event);

	return event;
};
const wait = (ms: number) => new Promise((resolve) => {
	setTimeout(resolve, ms);
});

test('GG-15: пальцем колонку берут удержанием и несут на полосу', async () => {
	await render(example({ groups: [byCity] }));
	const header = button('Клиент').element();
	const start = center(header);
	const target = { clientX: rect(bar().element()).left + 300, clientY: center(bar().element()).clientY };

	fire(header, 'pointerdown', { ...start, ...finger });
	fire(window, 'pointermove', { clientX: start.clientX + 5, clientY: start.clientY, ...finger });
	await frames();
	expect(ghost()).toBeNull();
	expect(touchMove(header).defaultPrevented).toBe(false);

	// палец ещё на месте, а копия уже видна: колонку взяли
	await expect.poll(() => ghost()?.textContent).toBe('Клиент');
	// страница и грид под пальцем не прокручиваются
	expect(touchMove(header).defaultPrevented).toBe(true);

	fire(window, 'pointermove', { ...target, ...finger });
	// второй палец колонку не уводит и не отпускает
	fire(window, 'pointermove', { clientX: 5000, clientY: 5000, ...finger, pointerId: 6, isPrimary: false });
	fire(window, 'pointerup', { ...finger, pointerId: 6, isPrimary: false });
	await frames();
	expect(ghost()).not.toBeNull();

	fire(window, 'pointerup', finger);
	header.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
	await frames();
	expect(ghost()).toBeNull();
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({ page: 1, pageSize: 20, groups: [byCity, byClient] });
});

test('GG-15: свайп по шапке прокручивает, касание сортирует', async () => {
	await render(example());
	const header = button('Клиент').element();
	const start = center(header);

	fire(header, 'pointerdown', { ...start, ...finger });
	fire(window, 'pointermove', { clientX: start.clientX + 20, clientY: start.clientY, ...finger });
	expect(touchMove(header).defaultPrevented).toBe(false);
	await wait(400);
	expect(ghost()).toBeNull();
	fire(window, 'pointercancel', finger);

	fire(header, 'pointerdown', { ...start, ...finger });
	fire(window, 'pointerup', finger);
	(header as HTMLElement).click();
	expect(onQueryChange).toHaveBeenCalledOnce();
	await wait(400);
	expect(ghost()).toBeNull();
});

test('GG-15: группу в полосе переставляют пальцем', async () => {
	await render(example({ groups: [byCity, byClient] }));
	const [first, second] = bar().element().querySelectorAll('[data-group]');
	const { right, top } = rect(second);

	fire(first as Element, 'pointerdown', { ...center(first as Element), ...finger });
	await expect.poll(() => ghost()?.textContent).toBe('Город');
	fire(window, 'pointermove', { clientX: right - 2, clientY: top + 5, ...finger });
	fire(window, 'pointerup', finger);
	await frames();
	expect(onQueryChange.mock.lastCall?.[0].groups).toEqual([byClient, byCity]);
});

test('GG-15: колонку взяли и отпустили на месте: сортировка не меняется', async () => {
	await render(example());
	const header = button('Клиент').element() as HTMLElement;

	fire(header, 'pointerdown', { ...center(header), ...finger });
	await expect.poll(() => ghost()?.textContent).toBe('Клиент');
	fire(window, 'pointerup', finger);
	// после касания клик приходит отдельно и с задержкой
	await wait(50);
	header.click();
	expect(onQueryChange).not.toHaveBeenCalled();

	// следующее касание снова сортирует, даже если клика после переноса не было
	fire(header, 'pointerdown', { ...center(header), ...finger });
	await expect.poll(() => ghost()?.textContent).toBe('Клиент');
	fire(window, 'pointerup', finger);
	fire(header, 'pointerdown', { ...center(header), ...finger });
	fire(window, 'pointerup', finger);
	header.click();
	expect(onQueryChange).toHaveBeenCalledOnce();
});

test('GG-15: второй палец на шапке перенос не обрывает', async () => {
	await render(example());
	const header = button('Клиент').element();

	fire(header, 'pointerdown', { ...center(header), ...finger });
	await expect.poll(() => ghost()?.textContent).toBe('Клиент');
	fire(button('Город').element(), 'pointerdown', { ...center(button('Город').element()), ...finger, pointerId: 6, isPrimary: false });
	await frames();
	expect(ghost()?.textContent).toBe('Клиент');
	fire(window, 'pointermove', { ...center(bar().element()), ...finger });
	fire(window, 'pointerup', finger);
	await frames();
	expect(onQueryChange.mock.lastCall?.[0].groups).toEqual([byClient]);
});

test('GG-15: удержание не выделяет текст, а Safari ждёт страницу с первого касания', async () => {
	const listen = vi.spyOn(Element.prototype, 'addEventListener');

	await render(example({ groups: [byCity] }));
	const client = page.getByRole('columnheader', { name: 'Клиент' }).element();
	const sum = page.getByRole('columnheader', { name: 'Сумма' }).element();
	const chip = bar().element().querySelector('[data-group]');
	const waiting = listen.mock.calls
		.map(([type, , options], index) => type === 'touchmove' && typeof options === 'object' && options.passive === false
			? listen.mock.contexts[index]
			: undefined);

	listen.mockRestore();
	expect(getComputedStyle(client).userSelect).toBe('none');
	expect(getComputedStyle(sum).userSelect).not.toBe('none');
	expect(waiting).toContain(client);
	expect(waiting).toContain(chip);
	expect(waiting).not.toContain(sum);
});

test('GG-8: порядок, вложенность и удаление группы', async () => {
	await render(example({ groups: [byCity, byClient] }));

	await bar().getByRole('button', { name: 'Город' }).first().click();
	expect(onQueryChange.mock.lastCall?.[0])
		.toEqual({ page: 1, pageSize: 20, groups: [{ columnId: 'city', direction: 'desc' }, byClient] });
	await bar().getByRole('button', { name: 'Город' }).first().click();
	expect(onQueryChange.mock.lastCall?.[0].groups).toEqual([byCity, byClient]);

	const [first, second] = bar().element().querySelectorAll('[data-group]');
	const { left, right, top } = rect(second);

	// место перед следующей группой это то же самое место
	await drag(first as Element, { clientX: left + 2, clientY: top + 5 });
	await drop(first as Element);
	expect(onQueryChange).toHaveBeenCalledTimes(2);

	await drag(first as Element, { clientX: right - 2, clientY: top + 5 });
	await drop(first as Element);
	expect(onQueryChange.mock.lastCall?.[0].groups).toEqual([byClient, byCity]);
	expect(onQueryChange).toHaveBeenCalledTimes(3);

	// переставленная группа сохраняет свой порядок
	await bar().getByRole('button', { name: 'Клиент' }).first().click();
	await drag(bar().element().querySelector('[data-group]') as Element, { clientX: right - 2, clientY: top + 5 });
	await drop(bar().element());
	expect(onQueryChange.mock.lastCall?.[0].groups).toEqual([byCity, { columnId: 'client', direction: 'desc' }]);

	await button('Убрать: Город').click();
	expect(onQueryChange.mock.lastCall?.[0].groups).toEqual([{ columnId: 'client', direction: 'desc' }]);
	await button('Убрать: Клиент').click();
	expect(lines()).toHaveLength(5);
});

test('GG-10: изменения ждут кнопки «Применить»', async () => {
	await render(example({ groups: [byCity], manual: true }));
	await expect.element(button('Применить')).toBeDisabled();

	const header = button('Клиент').element();

	await drag(header, { clientX: rect(bar().element()).left + 300, clientY: center(bar().element()).clientY });
	await drop(header);
	expect(chips()).toEqual(['Город', 'Клиент']);
	expect(onQueryChange).not.toHaveBeenCalled();
	expect(lines()).toHaveLength(8);

	await button('Применить').click();
	expect(onQueryChange).toHaveBeenCalledExactlyOnceWith({ page: 1, pageSize: 20, groups: [byCity, byClient] });
	expect(lines()).toHaveLength(12);
	await expect.element(button('Применить')).toBeDisabled();

	// вернули как было: применять нечего
	await button('Убрать: Клиент').click();
	await expect.element(button('Применить')).toBeEnabled();
	await drag(header, { clientX: rect(bar().element()).left + 300, clientY: center(bar().element()).clientY });
	await drop(header);
	await expect.element(button('Применить')).toBeDisabled();

	// ещё не применили, а группы сменила сама страница: ждать больше нечего
	await button('Убрать: Город').click();
	await button('Сбросить').click();
	expect(chips()).toEqual([]);
	await expect.element(button('Применить')).toBeDisabled();
	await drag(header, center(bar().element()));
	await drop(header);
	await button('Применить').click();
	expect(chips()).toEqual(['Клиент']);

	// применили, а потом сменила страница
	await button('Убрать: Клиент').click();
	await button('Применить').click();
	await button('Сбросить').click();
	expect(chips()).toEqual([]);
});

test('GG-11: отступ постоянной ширины, закреплённые и заголовок группы не уезжают', async () => {
	const { rerender } = await render(example({ groups: [byCity, byClient], width: 900 }));

	await frames();
	const cells = () => [...table().querySelectorAll('tbody tr')]
		.find(({ textContent }) => textContent === '1АннаМинск10')?.children ?? [];
	const widths = () => [...cells()].map((cell) => rect(cell).width);
	const free = 900 - 54;

	expect(widths().slice(0, 2)).toEqual([27, 27]);
	expect(widths()[2]).toBeCloseTo(free * 60 / 420, 0);
	expect(widths()[3]).toBeCloseTo(free * 120 / 420, 0);
	expect(scroller().scrollWidth).toBe(900);

	await rerender(example({ groups: [byCity, byClient], width: 300, pinned: { id: true } }));
	await frames();
	const { left } = rect(scroller());

	scroller().scrollLeft = 120;
	await frames();
	expect(scroller().scrollLeft).toBe(120);
	expect([...cells()].slice(0, 3).map((cell) => rect(cell).left - left)).toEqual([0, 27, 54]);

	// то же у строки итогов: она начинается со своего уровня
	await rerender(example({
		groups: [byCity, byClient],
		width: 300,
		pinned: { id: true },
		getGroupInfo: () => ({ totals: { sum: 7 } })
	}));
	const footer = [...table().querySelectorAll('tbody tr')].find(({ textContent }) => textContent === '7 ₽');

	expect([...footer?.children ?? []].slice(0, 3).map((cell) => rect(cell).left - left)).toEqual([0, 27, 54]);

	const titles = [...table().querySelectorAll('tbody button')].map((element) => rect(element).left - left);

	expect(titles.slice(0, 2)).toEqual([0, 27]);

	// широкий грид с закреплённой колонкой: место следующей учитывает и отступ, и растяжение
	await rerender(example({ groups: [byCity], width: 900, pinned: { id: true, client: true } }));
	await frames();
	const second = [...table().tHead?.rows[0]?.cells ?? []][2] as HTMLElement;

	expect(parseFloat(getComputedStyle(second).left)).toBeCloseTo(rect(second).left - left, 0);
});

test('GG-11: без закреплённых колонок заголовки и отступы тоже на месте', async () => {
	await render(example({ groups: [byCity, byClient], width: 300 }));
	await frames();
	const getPlaces = () => [
		...table().querySelectorAll('tbody button + span'),
		...table().querySelectorAll('tbody tr:nth-of-type(3) td:nth-child(-n+2)'),
		...table().querySelectorAll('thead th:nth-child(-n+2)')
	].map((element) => rect(element).left);
	const before = getPlaces();

	scroller().scrollLeft = 120;
	await frames();
	expect(scroller().scrollLeft).toBe(120);
	expect(getPlaces()).toEqual(before);

	// граница закреплённой части тут ни к чему: закреплены только отступы
	expect(table().querySelector('[data-pinned="last"]')).toBeNull();
	// а обычная линия после отступа остаётся с ним, у заголовка вложенной группы тоже
	const indents = [...table().querySelectorAll('[data-pinned="inner"]')];

	expect(indents).toContain(table().querySelector('tbody tr:nth-of-type(2) td:first-child'));

	for (const cell of indents) {
		expect(getComputedStyle(cell).borderInlineEndWidth).toBe('1px');
		expect(cell.nextElementSibling && getComputedStyle(cell.nextElementSibling).borderInlineStartWidth).toBe('0px');
	}
});

test('GG-12: в разметке только видимые строки', async () => {
	const many = Array.from(
		{ length: 2000 },
		(_, index): Order => ({ id: index, city: `Город ${String(index % 50)}`, client: 'Анна', sum: 1 })
	);

	await render(example({ groups: [byCity], given: many, height: 300 }));
	expect(lines().length).toBeLessThan(30);
	// шапка, 50 заголовков, строки и итоги
	expect(table().getAttribute('aria-rowcount')).toBe('2052');

	await level('Свернуть всё').click();
	expect(table().getAttribute('aria-rowcount')).toBe('52');
	expect(lines().length).toBeLessThan(30);
	scroller().scrollTop = 5000;
	await frames(5);
	expect(lines()[lines().length - 1]).toBe('Город 49 всего: 40');
});

test('GG-13: null стирает общие итоги, пустой ответ нет, без значения ноль', async () => {
	const { rerender } = await render(example({ totals: null }));
	const foot = () => table().tFoot?.textContent;

	expect(foot()).toBe('');
	await rerender(example({ totals: { sum: 150 } }));
	expect(foot()).toBe('150 ₽');
	await rerender(example({ totals: {} }));
	expect(foot()).toBe('150 ₽');
	await rerender(example({ totals: null }));
	expect(foot()).toBe('');
	await rerender(example({ totals: { sum: 150 } }));
	expect(foot()).toBe('150 ₽');
	await rerender(example({ totals: { other: 1 } }));
	expect(foot()).toBe('0 ₽');
});

test('GC-4: ширины служебных колонок в настройки не попадают', async () => {
	const onStateChange = vi.fn();

	function Resized() {
		const gridColumns = useGridColumns<Order>({ onStateChange, defaultState: { widths: { old: 5 } } });
		const grouping = useGridGrouping<Order>({ query: { page: 1, pageSize: 20, groups: [byCity] }, onQueryChange });

		return (
			<div style={{ inlineSize: 449 }}>
				<Grid columns={columns} rows={rows} getRowKey={({ id }) => id} height={300} features={[gridColumns, grouping]}/>
			</div>
		);
	}

	await render(<Resized/>);
	await frames();
	const header = page.getByRole('columnheader', { name: 'Клиент' }).element();
	const handle = header.querySelector('[aria-hidden]') as HTMLElement;
	const { clientX } = center(handle);

	handle.setPointerCapture = vi.fn();
	fire(handle, 'pointerdown', { clientX });
	fire(handle, 'pointermove', { clientX: clientX + 30 });
	fire(handle, 'lostpointercapture');
	expect(rect(header).width).toBe(150);
	expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ widths: { old: 5, id: 60, client: 150, city: 120, sum: 120 } });
	expect(rect(table().querySelector('th')).width).toBe(27);
});

test('GG-7: кнопку отпустили за окном: перетаскивание кончилось', async () => {
	await render(example());
	const header = button('Клиент').element();

	await drag(header, center(bar().element()));
	expect(ghost()).not.toBeNull();
	fire(window, 'pointermove', { ...center(bar().element()), buttons: 0 });
	await frames();
	expect(ghost()).toBeNull();
	fire(window, 'pointerup');
	await frames();
	expect(onQueryChange).not.toHaveBeenCalled();
});

test('GG-7: в недоступной части страницы колонки не перетаскивают', async () => {
	await render(<fieldset disabled>{example()}</fieldset>);
	const header = page.getByRole('columnheader', { name: 'Клиент' }).element();

	await drag(header, center(bar().element()));
	expect(ghost()).toBeNull();
	await drop(header);
	expect(onQueryChange).not.toHaveBeenCalled();
});

test('GG-8: порядок группы слышен скринридеру', async () => {
	await render(example({ groups: [byCity] }));
	const order = bar().getByRole('button', { name: 'Город' }).first();

	await expect.element(order).toHaveAccessibleDescription('По возрастанию');
	await order.click();
	await expect.element(order).toHaveAccessibleDescription('По убыванию');
});
