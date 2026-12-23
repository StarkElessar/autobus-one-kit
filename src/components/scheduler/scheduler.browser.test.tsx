import '#styles/tokens.css';

import type { MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { DropDownList } from '#components/drop-down-list';
import { applyTheme } from '#storybook/themes';

import { getSchedulerRange, Scheduler, type SchedulerProps } from '.';

interface EventItem {
	id: string;
	title: string;
	start: Date | null;
	end: Date | null;
	color?: string | undefined;
}

type SchedulerTestProps = Partial<SchedulerProps<EventItem>> & {
	pageWidth?: number | undefined;
	pageHeight?: number | undefined;
};

const base = new Date(2026, 11, 23);
const noEvents: readonly EventItem[] = [];

const december = (day: number, hours = 0, minutes = 0) => new Date(2026, 11, day, hours, minutes);

const makeEvent = (
	id: string,
	title: string,
	start: Date | null,
	end: Date | null
): EventItem => ({ id, title, start, end });

const getEventKey = (item: EventItem) => item.id;
const getEventTitle = (item: EventItem) => item.title;
const getStart = (item: EventItem) => item.start;
const getEnd = (item: EventItem) => item.end;
const getEventColor = (item: EventItem) => item.color;

const scheduler = ({
	pageWidth = 1000,
	pageHeight = 800,
	...props
}: SchedulerTestProps = {}) => (
	<div
		data-testid='page'
		style={{ width: pageWidth, height: pageHeight, display: 'flex', flexDirection: 'column' }}
	>
		<Scheduler<EventItem>
			events={noEvents}
			getEventKey={getEventKey}
			getEventTitle={getEventTitle}
			getStart={getStart}
			getEnd={getEnd}
			getEventColor={getEventColor}
			defaultDate={base}
			{...props}
		/>
	</div>
);

function query(selector: string, container: ParentNode = document): HTMLElement {
	const element = container.querySelector<HTMLElement>(selector);

	if (!element) {
		throw new Error(`Не найден элемент: ${selector}`);
	}

	return element;
}

function queryAll<T extends HTMLElement = HTMLElement>(
	selector: string,
	container: ParentNode = document
): T[] {
	return [...container.querySelectorAll<T>(selector)];
}

function pick<T>(items: readonly T[], index: number): T {
	const item = items[index];

	if (item === undefined) {
		throw new Error(`Не найден элемент с номером ${String(index)}`);
	}

	return item;
}

const textOf = (element: Element): string => element.textContent;
const ownText = (element: Element | null): string => element ? textOf(element) : '';

const root = () => query('[data-scheduler]');
const scroller = () => query('[data-scheduler-scroller]');
const head = () => query('[data-scheduler-head]');
const daysArea = () => query('[data-scheduler-days]');
const dayHeadOf = (date: string) => query(`[data-scheduler-day-head="${date}"]`);
const dayColumnOf = (date: string) => query(`[data-scheduler-day="${date}"]`);
const dayColumns = () => queryAll('[data-scheduler-day]');
const monthWeeks = () => queryAll('[data-scheduler-week]');
const monthCellOf = (date: string) => query(`[data-scheduler-week] [data-scheduler-cell="${date}"]`);
const monthCells = () => queryAll('[data-scheduler-week] [data-scheduler-cell]');
const strip = () => document.querySelector<HTMLElement>('[data-scheduler-strip]');
const stripCellOf = (date: string) => query(`[data-scheduler-strip] [data-scheduler-cell="${date}"]`);
const eventOf = (key: string, container: ParentNode = document) =>
	query(`[data-scheduler-event="${key}"]`, container);
const eventElements = (key: string) => queryAll(`[data-scheduler-event="${key}"]`);
const copyElements = () => queryAll('[data-scheduler-copy]');
const nowLine = () => document.querySelector<HTMLElement>('[data-scheduler-now]');
const titleButton = () => query('[data-schedule-title]');
const titleText = () => textOf(titleButton()).trim();
const hourLabels = () => queryAll('[data-scheduler-hour]').map((element) => textOf(element).trim());
const agendaRoot = () => query('[data-scheduler-agenda]');
const agendaRows = () => queryAll('[data-scheduler-agenda-row]');
const agendaTimes = () => queryAll('[data-scheduler-agenda-time]');
const agendaDates = () => queryAll<HTMLTableCellElement>('th[data-scheduler-agenda-date]');
const emptyState = () => document.querySelector<HTMLElement>('[data-scheduler-empty]');
const monthWeekOf = (date: string) => {
	const week = monthCellOf(date).closest<HTMLElement>('[data-scheduler-week]');

	if (!week) {
		throw new Error(`Не найдена неделя месяца для ${date}`);
	}

	return week;
};

const pointer = (
	type: string,
	target: EventTarget,
	x: number,
	y: number,
	extra: PointerEventInit = {}
) => {
	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		button: 0,
		buttons: type === 'pointerup' ? 0 : 1,
		pointerId: 1,
		isPrimary: true,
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

const dragBetween = async (
	element: Element,
	start: { clientX: number; clientY: number },
	end: { clientX: number; clientY: number },
	pointerType = 'mouse'
) => {
	pointer('pointerdown', element, start.clientX, start.clientY, { pointerType });
	pointer('pointermove', document, end.clientX, end.clientY, { pointerType });
	pointer('pointerup', document, end.clientX, end.clientY, { pointerType });
	await frames();
};

const dragBy = async (
	element: Element,
	dx: number,
	dy: number,
	pointerType = 'mouse'
) => {
	const start = centerOf(element);

	await dragBetween(element, start, {
		clientX: start.clientX + dx,
		clientY: start.clientY + dy
	}, pointerType);
};

const click = (element: Element, position: { x: number; y: number }) =>
	userEvent.click(element, { position });

const doubleClick = (element: Element, position: { x: number; y: number }) =>
	userEvent.dblClick(element, { position });

const expectInColumn = (element: Element, column: Element, top: number, height: number) => {
	const rect = element.getBoundingClientRect();
	const columnRect = column.getBoundingClientRect();

	// с зазором до линий сетки
	expect(rect.top - columnRect.top - top).toBeGreaterThanOrEqual(-1);
	expect(rect.top - columnRect.top - top).toBeLessThanOrEqual(5);
	expect(height - rect.height).toBeGreaterThanOrEqual(-1);
	expect(height - rect.height).toBeLessThanOrEqual(8);
};

const topTime = (from: number) => {
	const column = pick(dayColumns(), 0);
	const top = head().getBoundingClientRect().bottom;
	const rect = column.getBoundingClientRect();

	return from + (top - rect.top) / 54;
};

const expectTopTime = (from: number, expected: number) => {
	expect(Math.abs(topTime(from) - expected)).toBeLessThanOrEqual(0.15);
};

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 12) });
	await page.viewport(1200, 800);
});

afterEach(() => {
	vi.useRealTimers();
});

test('SH-1: день показывает один столбец и листается на сутки', async () => {
	await render(scheduler({ defaultView: 'day', defaultDate: december(20) }));

	expect(titleText()).toBe('воскресенье, 20 декабря 2026 г.');
	expect(dayColumns().map((column) => column.getAttribute('data-scheduler-day'))).toEqual(['2026-12-20']);
	expect(textOf(dayHeadOf('2026-12-20')).trim()).toBe('вс, 20.12');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('понедельник, 21 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('воскресенье, 20 декабря 2026 г.');
});

test('SH-1: рабочая неделя показывает будни с понедельника по пятницу', async () => {
	await render(scheduler({ defaultView: 'workWeek', defaultDate: december(23) }));

	expect(titleText()).toBe('21.12.2026 - 25.12.2026');
	expect(dayColumns().map((column) => column.getAttribute('data-scheduler-day'))).toEqual([
		'2026-12-21',
		'2026-12-22',
		'2026-12-23',
		'2026-12-24',
		'2026-12-25'
	]);
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('28.12.2026 - 01.01.2027');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('21.12.2026 - 25.12.2026');
});

test('SH-1: рабочая неделя в воскресенье 27.12.2026 показывает 21-25.12', async () => {
	await render(scheduler({ defaultView: 'workWeek', defaultDate: december(27) }));

	expect(titleText()).toBe('21.12.2026 - 25.12.2026');
	expect(dayColumns().map((column) => column.getAttribute('data-scheduler-day'))).toEqual([
		'2026-12-21',
		'2026-12-22',
		'2026-12-23',
		'2026-12-24',
		'2026-12-25'
	]);
});

test('SH-1: неделя показывает семь дней и листается с понедельника', async () => {
	await render(scheduler({ defaultView: 'week', defaultDate: december(23) }));

	expect(titleText()).toBe('21.12.2026 - 27.12.2026');
	expect(dayColumns().map((column) => column.getAttribute('data-scheduler-day'))).toEqual([
		'2026-12-21',
		'2026-12-22',
		'2026-12-23',
		'2026-12-24',
		'2026-12-25',
		'2026-12-26',
		'2026-12-27'
	]);
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('28.12.2026 - 03.01.2027');
});

test('SH-1: месяц листается на месяц через границу года', async () => {
	await render(scheduler({ defaultView: 'month', defaultDate: december(23) }));

	expect(titleText()).toBe('Декабрь 2026');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('Январь 2027');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('Декабрь 2026');
});

test('SH-1: повестка показывает семь дней от выбранной даты и листается на семь дней', async () => {
	await render(scheduler({ defaultView: 'agenda', defaultDate: december(23) }));

	expect(titleText()).toBe('23.12.2026 - 29.12.2026');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('30.12.2026 - 05.01.2027');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('23.12.2026 - 29.12.2026');
});

test('SH-1: кнопки видов берутся из views, при одном виде кнопок нет', async () => {
	const screen = await render(scheduler({ defaultView: 'day', views: ['day', 'week'] }));

	expect(page.getByRole('button', { name: 'День' }).elements()).toHaveLength(1);
	expect(page.getByRole('button', { name: 'Неделя' }).elements()).toHaveLength(1);
	expect(page.getByRole('button', { name: 'Месяц' }).elements()).toHaveLength(0);
	expect(page.getByRole('button', { name: 'Рабочая неделя' }).elements()).toHaveLength(0);
	expect(page.getByRole('button', { name: 'Повестка' }).elements()).toHaveLength(0);
	await screen.rerender(scheduler({ defaultView: 'day', views: ['day'] }));
	expect(page.getByRole('button', { name: 'День' }).elements()).toHaveLength(0);
	expect(page.getByRole('button', { name: 'Неделя' }).elements()).toHaveLength(0);
});

test('SH-2: getSchedulerRange для месяца отдаёт все видимые дни шести недель', () => {
	expect(getSchedulerRange(december(23, 15, 30), 'month')).toEqual({
		start: new Date(2026, 10, 30),
		end: new Date(2027, 0, 10)
	});
	expect(getSchedulerRange(new Date(2027, 0, 15), 'month')).toEqual({
		start: new Date(2026, 11, 28),
		end: new Date(2027, 1, 7)
	});
});

test('SH-2: при листании месяца onRangeChange получает все видимые дни', async () => {
	const onRangeChange = vi.fn();

	await render(scheduler({
		defaultView: 'month',
		defaultDate: december(23),
		onRangeChange
	}));
	expect(onRangeChange).not.toHaveBeenCalled();
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(onRangeChange).toHaveBeenLastCalledWith({
		start: new Date(2026, 11, 28),
		end: new Date(2027, 1, 7)
	});
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(onRangeChange).toHaveBeenLastCalledWith({
		start: new Date(2026, 10, 30),
		end: new Date(2027, 0, 10)
	});
	expect(onRangeChange).toHaveBeenCalledTimes(2);
});

test('SH-2: месяц показывает шесть недель по семь дней и бледные дни соседних месяцев', async () => {
	await render(scheduler({ defaultView: 'month', defaultDate: december(23) }));

	expect(monthWeeks()).toHaveLength(6);
	for (const week of monthWeeks()) {
		expect(queryAll('[data-scheduler-cell]', week)).toHaveLength(7);
	}

	expect(monthCells()).toHaveLength(42);
	expect(monthCellOf('2026-11-30').hasAttribute('data-outside')).toBe(true);
	expect(monthCellOf('2026-12-01').hasAttribute('data-outside')).toBe(false);
	expect(monthCellOf('2026-12-23').hasAttribute('data-outside')).toBe(false);
	expect(monthCellOf('2026-12-31').hasAttribute('data-outside')).toBe(false);
	expect(monthCellOf('2027-01-10').hasAttribute('data-outside')).toBe(true);
});

test('SH-3: в дне и неделе строка полчаса 27px, слева подписи часов, сверху день и число', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 9));

	await render(scheduler({
		defaultView: 'day',
		hours: 'all',
		events: [event]
	}));
	expect(hourLabels()).toHaveLength(24);
	expect(pick(hourLabels(), 0)).toBe('00:00');
	expect(pick(hourLabels(), 23)).toBe('23:00');
	expectInColumn(eventOf('ev'), dayColumnOf('2026-12-23'), 8 * 54, 54);
	expect(textOf(dayHeadOf('2026-12-23')).trim()).toBe('ср, 23.12');
});

test('SH-3: в неделе столбец это день, в шапке дни недели и числа', async () => {
	await render(scheduler({ defaultView: 'week', defaultDate: december(23), hours: 'work' }));

	expect(dayColumns()).toHaveLength(7);
	expect(dayColumns().map((column) => column.getAttribute('data-scheduler-day'))).toEqual([
		'2026-12-21',
		'2026-12-22',
		'2026-12-23',
		'2026-12-24',
		'2026-12-25',
		'2026-12-26',
		'2026-12-27'
	]);
	expect(textOf(dayHeadOf('2026-12-21')).trim()).toBe('пн, 21.12');
	expect(textOf(dayHeadOf('2026-12-23')).trim()).toBe('ср, 23.12');
	expect(textOf(dayHeadOf('2026-12-27')).trim()).toBe('вс, 27.12');
	expect(daysArea()).toBeTruthy();
});

test('SH-4: событие 08:10-08:40 занимает 08:00-09:00', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8, 10), december(23, 8, 40));

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event]
	}));
	expectInColumn(eventOf('ev'), dayColumnOf('2026-12-23'), (8 - 6) * 54, 54);
});

test('SH-4: событие 22:00-06:00 через полночь лежит двумя кусками в разных столбцах', async () => {
	const event = makeEvent('cross', 'Ночная смена', december(23, 22), december(24, 6));

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'all',
		events: [event]
	}));
	const pieces = eventElements('cross');

	expect(pieces).toHaveLength(2);
	const first = pieces.find((piece) => piece.closest('[data-scheduler-day]')?.getAttribute('data-scheduler-day') === '2026-12-23');
	const second = pieces.find((piece) => piece.closest('[data-scheduler-day]')?.getAttribute('data-scheduler-day') === '2026-12-24');

	if (!first || !second) {
		throw new Error('Не найдены куски события в двух столбцах');
	}

	expectInColumn(first, dayColumnOf('2026-12-23'), 22 * 54, 2 * 54);
	expectInColumn(second, dayColumnOf('2026-12-24'), 0, 6 * 54);
	expect(first.hasAttribute('data-cut-end')).toBe(true);
	expect(second.hasAttribute('data-cut-start')).toBe(true);
});

test('SH-4: событие, которое кончилось в полночь, даёт один кусок', async () => {
	const event = makeEvent('midnight', 'Ночная смена', december(23, 22), december(24));

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'all',
		events: [event]
	}));
	const pieces = eventElements('midnight');

	expect(pieces).toHaveLength(1);
	expect(pick(pieces, 0).closest('[data-scheduler-day]')?.getAttribute('data-scheduler-day')).toBe('2026-12-23');
	expectInColumn(pick(pieces, 0), dayColumnOf('2026-12-23'), 22 * 54, 2 * 54);
});

test('SH-5: два пересекающихся события делят ширину дня поровну', async () => {
	const events = [
		makeEvent('a', 'Встреча', december(23, 8), december(23, 10)),
		makeEvent('b', 'Звонок', december(23, 9), december(23, 11))
	];

	await render(scheduler({ defaultView: 'day', hours: 'work', events }));
	const columnRect = dayColumnOf('2026-12-23').getBoundingClientRect();
	const a = eventOf('a').getBoundingClientRect();
	const b = eventOf('b').getBoundingClientRect();
	const half = columnRect.width / 2;

	expect(Math.abs(a.width - half)).toBeLessThanOrEqual(7);
	expect(Math.abs(b.width - half)).toBeLessThanOrEqual(7);
	expect(Math.abs(Math.min(a.left, b.left) - columnRect.left)).toBeLessThanOrEqual(4);
	expect(Math.abs(Math.max(a.left, b.left) - (columnRect.left + half))).toBeLessThanOrEqual(4);
	expect(a.right <= b.left + 1 || b.right <= a.left + 1).toBe(true);
});

test('SH-5: три пересекающихся события делят ширину дня на три части', async () => {
	const events = [
		makeEvent('a', 'Встреча', december(23, 8), december(23, 11)),
		makeEvent('b', 'Звонок', december(23, 8), december(23, 10)),
		makeEvent('c', 'Доставка', december(23, 9), december(23, 12))
	];

	await render(scheduler({ defaultView: 'day', hours: 'work', events }));
	const columnRect = dayColumnOf('2026-12-23').getBoundingClientRect();
	const rects = events.map((event) => eventOf(event.id).getBoundingClientRect());
	const third = columnRect.width / 3;

	for (const rect of rects) {
		expect(Math.abs(rect.width - third)).toBeLessThanOrEqual(7);
	}

	const lefts = rects.map((rect) => rect.left).sort((first, second) => first - second);

	for (let index = 0; index < 3; index++) {
		expect(Math.abs(pick(lefts, index) - (columnRect.left + third * index))).toBeLessThanOrEqual(4);
	}
});

test('SH-5: цепочка А-Б-В ставит А и В рядом, а соседнее событие занимает всю ширину', async () => {
	const events = [
		makeEvent('a', 'Встреча', december(23, 8), december(23, 10)),
		makeEvent('b', 'Звонок', december(23, 9), december(23, 11)),
		makeEvent('c', 'Доставка', december(23, 10), december(23, 12)),
		makeEvent('d', 'Отчёт', december(23, 12), december(23, 13))
	];

	await render(scheduler({ defaultView: 'day', hours: 'work', events }));
	const columnRect = dayColumnOf('2026-12-23').getBoundingClientRect();
	const a = eventOf('a').getBoundingClientRect();
	const b = eventOf('b').getBoundingClientRect();
	const c = eventOf('c').getBoundingClientRect();
	const d = eventOf('d').getBoundingClientRect();
	const half = columnRect.width / 2;

	expect(Math.abs(a.left - c.left)).toBeLessThanOrEqual(4);
	expect(Math.abs(a.width - half)).toBeLessThanOrEqual(7);
	expect(Math.abs(c.width - half)).toBeLessThanOrEqual(7);
	expect(Math.abs(b.width - half)).toBeLessThanOrEqual(7);
	expect(Math.abs(b.left - (columnRect.left + half))).toBeLessThanOrEqual(4);
	expect(a.bottom <= c.top + 1).toBe(true);
	expect(Math.abs(d.width - columnRect.width)).toBeLessThanOrEqual(7);
	expect(Math.abs(d.left - columnRect.left)).toBeLessThanOrEqual(4);
});

test('SH-6: полоса есть только при длинных событиях', async () => {
	const screen = await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'work',
		events: [makeEvent('short', 'Встреча', december(23, 8), december(23, 10))]
	}));

	expect(strip()).toBeNull();
	await screen.rerender(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'work',
		events: [makeEvent('long', 'Смена', december(23, 10), december(24, 12))]
	}));
	expect(strip()).not.toBeNull();
	expect(eventOf('long', query('[data-scheduler-strip]'))).toBeTruthy();
});

test('SH-6: событие 00:00-23:59:59 занимает день целиком в полосе', async () => {
	const event = makeEvent('full', 'Смена', december(23), new Date(2026, 11, 23, 23, 59, 59));

	await render(scheduler({ defaultView: 'week', defaultDate: december(23), events: [event] }));
	const cellRect = stripCellOf('2026-12-23').getBoundingClientRect();
	const piece = eventOf('full', query('[data-scheduler-strip]')).getBoundingClientRect();

	expect(eventElements('full')).toHaveLength(1);
	expect(Math.abs(piece.left - cellRect.left)).toBeLessThanOrEqual(4);
	expect(Math.abs(piece.right - cellRect.right)).toBeLessThanOrEqual(4);
	expect(queryAll('[data-scheduler-event="full"]', daysArea())).toHaveLength(0);
});

test('SH-6: событие на три дня лежит одним элементом в полосе', async () => {
	const event = makeEvent('three', 'Смена', december(23, 10), december(25, 12));

	await render(scheduler({ defaultView: 'week', defaultDate: december(21), events: [event] }));
	const piece = eventOf('three', query('[data-scheduler-strip]')).getBoundingClientRect();
	const startCell = stripCellOf('2026-12-23').getBoundingClientRect();
	const endCell = stripCellOf('2026-12-25').getBoundingClientRect();

	expect(eventElements('three')).toHaveLength(1);
	expect(Math.abs(piece.left - startCell.left)).toBeLessThanOrEqual(4);
	expect(Math.abs(piece.right - endCell.right)).toBeLessThanOrEqual(4);
});

test('SH-6: событие без начала или конца обрезано по краю периода и лежит в полосе', async () => {
	const events = [
		makeEvent('null-start', 'Встреча', null, december(23, 10)),
		makeEvent('null-end', 'Доставка', december(25, 14), null)
	];

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		events
	}));
	const stripRoot = query('[data-scheduler-strip]');
	const startPiece = eventOf('null-start', stripRoot);
	const endPiece = eventOf('null-end', stripRoot);
	const firstCell = stripCellOf('2026-12-21').getBoundingClientRect();
	const thirdCell = stripCellOf('2026-12-23').getBoundingClientRect();
	const fourthCell = stripCellOf('2026-12-25').getBoundingClientRect();
	const lastCell = stripCellOf('2026-12-27').getBoundingClientRect();

	expect(startPiece.hasAttribute('data-cut-start')).toBe(true);
	expect(endPiece.hasAttribute('data-cut-end')).toBe(true);
	expect(Math.abs(startPiece.getBoundingClientRect().left - firstCell.left)).toBeLessThanOrEqual(4);
	expect(Math.abs(startPiece.getBoundingClientRect().right - thirdCell.right)).toBeLessThanOrEqual(4);
	expect(Math.abs(endPiece.getBoundingClientRect().left - fourthCell.left)).toBeLessThanOrEqual(4);
	expect(Math.abs(endPiece.getBoundingClientRect().right - lastCell.right)).toBeLessThanOrEqual(4);
});

test('SH-6: длинное событие не меняет часы при hours=events', async () => {
	const events = [
		makeEvent('short', 'Встреча', december(23, 8), december(23, 10)),
		makeEvent('long', 'Смена', december(23, 22), december(25, 6))
	];

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'events',
		events
	}));

	expect(hourLabels()).toEqual(['08:00', '09:00']);
	expect(strip()).not.toBeNull();
});

test('SH-6: много длинных событий не закрывают сетку, полоса прокручивается сама', async () => {
	const many = Array.from({ length: 12 }, (_, index) => makeEvent(`e${String(index)}`, 'Ремонт', december(21), december(24)));

	await render(scheduler({ pageHeight: 400, defaultView: 'week', hours: 'work', events: many }));
	const strip = query('[data-scheduler-strip]');

	expect(head().getBoundingClientRect().height).toBeLessThan(scroller().clientHeight - 2 * 54);
	expect(strip.scrollHeight).toBeGreaterThan(strip.clientHeight);
	// полоса прокрутки сдвинула бы дни относительно сетки
	expect(strip.clientWidth).toBe(strip.offsetWidth);
});

test('SH-7: шесть событий одного дня месяца видны все и не налезают друг на друга', async () => {
	const events = Array.from({ length: 6 }, (_, index) => makeEvent(
		`ev-${String(index + 1)}`,
		`Событие ${String(index + 1)}`,
		december(23, 8 + index),
		december(23, 9 + index)
	));

	await render(scheduler({ defaultView: 'month', defaultDate: december(23), events }));
	const cell = monthCellOf('2026-12-23');
	const cellRect = cell.getBoundingClientRect();
	const rects = events.map((event) => eventOf(event.id).getBoundingClientRect());

	for (const rect of rects) {
		expect(rect.width).toBeGreaterThan(0);
		expect(rect.height).toBeGreaterThan(0);
		expect(rect.top).toBeGreaterThanOrEqual(cellRect.top - 2);
		expect(rect.bottom).toBeLessThanOrEqual(cellRect.bottom + 2);
		expect(rect.left).toBeGreaterThanOrEqual(cellRect.left - 2);
		expect(rect.right).toBeLessThanOrEqual(cellRect.right + 2);
	}

	const ordered = [...rects].sort((first, second) => first.top - second.top);

	for (let index = 1; index < ordered.length; index++) {
		expect(pick(ordered, index).top).toBeGreaterThanOrEqual(pick(ordered, index - 1).bottom - 1);
	}
});

test('SH-7: в месяце неделя с событиями становится выше', async () => {
	const events = Array.from({ length: 6 }, (_, index) => makeEvent(
		`ev-${String(index + 1)}`,
		`Событие ${String(index + 1)}`,
		december(23, 8 + index),
		december(23, 9 + index)
	));
	const screen = await render(scheduler({ defaultView: 'month', defaultDate: december(23), events }));
	const heightWith = monthWeekOf('2026-12-23').getBoundingClientRect().height;

	await screen.rerender(scheduler({ defaultView: 'month', defaultDate: december(23), events: [] }));
	const heightWithout = monthWeekOf('2026-12-23').getBoundingClientRect().height;

	expect(heightWith).toBeGreaterThan(heightWithout);
});

test('SH-7: длинное событие через границу недели месяца идёт двумя кусками', async () => {
	const event = makeEvent('span', 'Смена', december(26, 10), december(30, 12));

	await render(scheduler({ defaultView: 'month', defaultDate: december(23), events: [event] }));
	const pieces = eventElements('span');

	expect(pieces).toHaveLength(2);
	const firstWeek = monthWeekOf('2026-12-26');
	const secondWeek = monthWeekOf('2026-12-28');
	const first = pieces.find((piece) => firstWeek.contains(piece));
	const second = pieces.find((piece) => secondWeek.contains(piece));

	if (!first || !second) {
		throw new Error('Куски события не разнесены по неделям месяца');
	}

	expect(first.hasAttribute('data-cut-end')).toBe(true);
	expect(second.hasAttribute('data-cut-start')).toBe(true);
	expect(first.getBoundingClientRect().left).toBeGreaterThanOrEqual(monthCellOf('2026-12-26').getBoundingClientRect().left - 4);
	expect(first.getBoundingClientRect().right).toBeLessThanOrEqual(monthCellOf('2026-12-27').getBoundingClientRect().right + 4);
	expect(second.getBoundingClientRect().left).toBeGreaterThanOrEqual(monthCellOf('2026-12-28').getBoundingClientRect().left - 4);
	expect(second.getBoundingClientRect().right).toBeLessThanOrEqual(monthCellOf('2026-12-30').getBoundingClientRect().right + 4);
});

test('SH-8: нажатие на число в месяце открывает этот день', async () => {
	const onDateChange = vi.fn();

	await render(scheduler({
		defaultView: 'month',
		defaultDate: december(23),
		onDateChange
	}));
	await userEvent.click(query('button', monthCellOf('2026-12-25')));
	expect(onDateChange).toHaveBeenCalledExactlyOnceWith(december(25));
	expect(titleText()).toBe('пятница, 25 декабря 2026 г.');
	expect(dayColumns().map((column) => column.getAttribute('data-scheduler-day'))).toEqual(['2026-12-25']);
});

test('SH-8: нажатие на день в шапке недели открывает этот день', async () => {
	const onDateChange = vi.fn();

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		onDateChange
	}));
	await userEvent.click(query('button', dayHeadOf('2026-12-25')));
	expect(onDateChange).toHaveBeenCalledExactlyOnceWith(december(25));
	expect(titleText()).toBe('пятница, 25 декабря 2026 г.');
	expect(dayColumns().map((column) => column.getAttribute('data-scheduler-day'))).toEqual(['2026-12-25']);
});

test('SH-8: без вида «День» число и заголовок дня не кнопки и дату не меняют', async () => {
	const onDateChange = vi.fn();
	const screen = await render(scheduler({
		view: 'week',
		defaultDate: december(23),
		views: ['week', 'month'],
		onDateChange
	}));

	expect(dayHeadOf('2026-12-23').querySelector('button')).toBeNull();
	expect(textOf(dayHeadOf('2026-12-23')).trim()).toBe('ср, 23.12');
	await userEvent.click(dayHeadOf('2026-12-23'));
	expect(onDateChange).not.toHaveBeenCalled();
	expect(titleText()).toBe('21.12.2026 - 27.12.2026');
	await screen.rerender(scheduler({
		view: 'month',
		defaultDate: december(23),
		views: ['month'],
		onDateChange
	}));
	expect(monthCellOf('2026-12-23').querySelector('button')).toBeNull();
	await userEvent.click(monthCellOf('2026-12-23'));
	expect(onDateChange).not.toHaveBeenCalled();
	expect(titleText()).toBe('Декабрь 2026');
});

test('SH-9: повестка показывает день, время и события одной таблицей по порядку времени', async () => {
	const events = [
		makeEvent('short', 'Встреча', december(23, 8), december(23, 10)),
		makeEvent('multi', 'Смена', december(23, 22), december(25, 6)),
		makeEvent('last', 'Доставка', december(25, 9), december(25, 11)),
		makeEvent('outside', 'Отчёт', december(30, 9), december(30, 10))
	];

	await render(scheduler({ defaultView: 'agenda', defaultDate: december(23), events }));
	const agenda = agendaRoot();
	const tables = agenda.tagName === 'TABLE' ? [agenda] : queryAll('table', agenda);
	const rows = agendaRows();

	expect(tables).toHaveLength(1);
	expect(rows).toHaveLength(5);
	expect(rows.every((row) => row.closest('table') === pick(tables, 0))).toBe(true);
	expect(agendaTimes().map((cell) => textOf(cell).trim())).toEqual([
		'08:00 - 10:00',
		'с 22:00',
		'весь день',
		'до 06:00',
		'09:00 - 11:00'
	]);
	expect(rows.map((row) => textOf(row))).toEqual([
		expect.stringContaining('Встреча'),
		expect.stringContaining('Смена'),
		expect.stringContaining('Смена'),
		expect.stringContaining('Смена'),
		expect.stringContaining('Доставка')
	]);
	expect(agendaDates().map((cell) => textOf(cell).trim())).toEqual([
		'ср, 23.12.2026',
		'чт, 24.12.2026',
		'пт, 25.12.2026'
	]);
	expect(agendaDates().map((cell) => cell.rowSpan)).toEqual([2, 1, 2]);
	expect(agendaDates().every((cell) => cell.tagName === 'TH')).toBe(true);
	expect(agendaDates().map((cell) => textOf(cell)).join(' ')).not.toContain('30.12.2026');
});

test('SH-9: без событий повестка показывает emptyText, а при загрузке пусто', async () => {
	const screen = await render(scheduler({ defaultView: 'agenda', defaultDate: december(23) }));

	expect(ownText(emptyState()).trim()).toBe('Нет записей для отображения');
	await screen.rerender(scheduler({
		defaultView: 'agenda',
		defaultDate: december(23),
		emptyText: <span>Событий нет</span>
	}));
	expect(ownText(emptyState()).trim()).toBe('Событий нет');
	await screen.rerender(scheduler({
		defaultView: 'agenda',
		defaultDate: december(23),
		emptyText: <span>Событий нет</span>,
		loading: true
	}));
	expect(emptyState()).toBeNull();
	expect(agendaRows()).toHaveLength(0);
	await expect.element(page.getByRole('status')).toBeVisible();
});

test('SH-10: сетка со всеми сутками открывается на начале рабочих часов', async () => {
	await render(scheduler({ defaultView: 'day', hours: 'all' }));
	expectTopTime(0, 6);
	expect(scroller().scrollTop).toBeGreaterThan(0);
});

test('SH-10: сетка со своими рабочими часами открывается на их начале', async () => {
	await render(scheduler({
		defaultView: 'day',
		hours: 'all',
		workDayStart: 8,
		workDayEnd: 18
	}));
	expectTopTime(0, 8);
});

test('SH-10: при листании, смене вида и часов сверху остаётся то же время', async () => {
	const screen = await render(scheduler({ pageHeight: 500, defaultView: 'day', hours: 'all' }));
	const area = scroller();

	area.scrollTop = 8 * 54;
	await frames();
	expectTopTime(0, 8);
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	await frames();
	expect(titleText()).toBe('четверг, 24 декабря 2026 г.');
	expectTopTime(0, 8);
	await userEvent.click(page.getByRole('button', { name: 'Неделя' }));
	await frames();
	expectTopTime(0, 8);
	await screen.rerender(scheduler({ pageHeight: 500, defaultDate: base, defaultView: 'day', hours: 'work' }));
	await frames();
	expectTopTime(6, 8);
	await screen.rerender(scheduler({ pageHeight: 500, defaultDate: base, defaultView: 'day', hours: 'all' }));
	await frames();
	expectTopTime(0, 8);
});

test('SH-11: в узком контейнере 400px дни не уже 80px и сетка прокручивается вбок', async () => {
	await render(scheduler({
		pageWidth: 400,
		pageHeight: 500,
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'work'
	}));
	const area = scroller();

	expect(dayColumns()).toHaveLength(7);
	for (const column of dayColumns()) {
		expect(column.getBoundingClientRect().width).toBeGreaterThanOrEqual(79.5);
	}

	expect(area.scrollWidth).toBeGreaterThan(area.clientWidth);
	const hourLabel = queryAll('[data-scheduler-hour]').find((element) => textOf(element).trim() === '08:00');

	if (!hourLabel) {
		throw new Error('Не найдена подпись 08:00');
	}

	const hourLeft = hourLabel.getBoundingClientRect().left;
	const headLeft = dayHeadOf('2026-12-23').getBoundingClientRect().left;
	const columnLeft = dayColumnOf('2026-12-23').getBoundingClientRect().left;

	expect(Math.abs(headLeft - columnLeft)).toBeLessThanOrEqual(1);
	area.scrollLeft = 120;
	await frames();
	expect(Math.abs(hourLabel.getBoundingClientRect().left - hourLeft)).toBeLessThanOrEqual(1);
	expect(Math.abs(dayHeadOf('2026-12-23').getBoundingClientRect().left
		- dayColumnOf('2026-12-23').getBoundingClientRect().left)).toBeLessThanOrEqual(1);
});

test('SH-11: шапка и полоса остаются на месте при вертикальной прокрутке', async () => {
	await render(scheduler({
		pageHeight: 300,
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'all',
		events: [makeEvent('long', 'Смена', december(23, 10), december(24, 12))]
	}));
	const area = scroller();
	const headTop = head().getBoundingClientRect().top;
	const stripTop = query('[data-scheduler-strip]').getBoundingClientRect().top;

	area.scrollTop = 300;
	await frames();
	expect(Math.abs(head().getBoundingClientRect().top - headTop)).toBeLessThanOrEqual(1);
	expect(Math.abs(query('[data-scheduler-strip]').getBoundingClientRect().top - stripTop)).toBeLessThanOrEqual(1);
});

test('SH-12: height fill занимает место страницы, но не меньше 300px, число задаёт высоту', async () => {
	const view = (height: SchedulerTestProps['height'], pageHeight: number) => scheduler({
		height,
		pageHeight
	});
	const rootHeight = () => root().getBoundingClientRect().height;
	const screen = await render(view('fill', 500));

	expect(Math.abs(rootHeight() - 500)).toBeLessThanOrEqual(1);
	await screen.rerender(view(350, 500));
	expect(Math.abs(rootHeight() - 350)).toBeLessThanOrEqual(1);
	await screen.rerender(view('fill', 200));
	expect(Math.abs(rootHeight() - 300)).toBeLessThanOrEqual(1);
	await screen.rerender(view(undefined, 500));
	expect(Math.abs(rootHeight() - 500)).toBeLessThanOrEqual(1);
});

test('SH-13: по умолчанию события не переносятся и не растягиваются', async () => {
	const onEventChange = vi.fn();
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 10));

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		onEventChange
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 40);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(element.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, start.clientX, start.clientY + 40);
	await frames();
	const edges = queryAll('[data-scheduler-edge]', element);

	for (const edge of edges) {
		await dragBy(edge, 0, 40);
	}

	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-13: canMove функцией разрешает перенос только своим событиям', async () => {
	const onEventChange = vi.fn();
	const events = [
		makeEvent('movable', 'Встреча', december(23, 8), december(23, 9)),
		makeEvent('fixed', 'Звонок', december(23, 10), december(23, 11))
	];

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events,
		canMove: (item: EventItem) => item.id === 'movable',
		onEventChange
	}));
	await dragBy(eventOf('fixed'), 0, 27);
	expect(onEventChange).not.toHaveBeenCalled();
	await dragBy(eventOf('movable'), 0, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		events[0],
		{ start: december(23, 8, 30), end: december(23, 9, 30) }
	);
});

test('SH-13: canResize функцией разрешает растягивание только своим событиям', async () => {
	const onEventChange = vi.fn();
	const events = [
		makeEvent('resizable', 'Встреча', december(23, 8), december(23, 10)),
		makeEvent('fixed', 'Звонок', december(23, 12), december(23, 14))
	];

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events,
		canResize: (item: EventItem) => item.id === 'resizable',
		onEventChange
	}));
	const fixedEdge = eventOf('fixed').querySelector<HTMLElement>('[data-scheduler-edge="end"]');

	if (fixedEdge) {
		await dragBy(fixedEdge, 0, 40);
	}

	expect(onEventChange).not.toHaveBeenCalled();
	await dragBy(query('[data-scheduler-edge="end"]', eventOf('resizable')), 0, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		events[0],
		{ start: december(23, 8), end: december(23, 10, 30) }
	);
});

test('SH-13: событие без начала или конца не трогается', async () => {
	const onEventChange = vi.fn();
	const events = [
		makeEvent('null-start', 'Встреча', null, december(23, 10)),
		makeEvent('null-end', 'Доставка', december(25, 14), null)
	];

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		events,
		canMove: true,
		canResize: true,
		onEventChange
	}));
	const dayWidth = dayColumnOf('2026-12-23').getBoundingClientRect().width;

	for (const event of events) {
		const element = eventOf(event.id, query('[data-scheduler-strip]'));
		const rect = element.getBoundingClientRect();
		const start = { clientX: rect.left + dayWidth * 0.25, clientY: rect.top + rect.height / 2 };

		pointer('pointerdown', element, start.clientX, start.clientY);
		pointer('pointermove', document, start.clientX + dayWidth, start.clientY);
		await frames();
		expect(copyElements()).toHaveLength(0);
		expect(element.hasAttribute('data-dragging')).toBe(false);
		pointer('pointerup', document, start.clientX + dayWidth, start.clientY);
		await frames();
	}

	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-13: в повестке ничего не перетаскивается', async () => {
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'agenda',
		defaultDate: december(23),
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 10))],
		canMove: true,
		canResize: true,
		onEventChange
	}));
	const row = pick(agendaRows(), 0);
	const start = centerOf(row);

	pointer('pointerdown', row, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX + 40, start.clientY);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(row.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, start.clientX + 40, start.clientY);
	await frames();
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-14: перенос начинается после сдвига на 4px', async () => {
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true,
		onEventChange
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 3);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(element.hasAttribute('data-dragging')).toBe(false);
	pointer('pointermove', document, start.clientX, start.clientY + 10);
	await frames();
	expect(copyElements().length).toBeGreaterThan(0);
	expect(element.hasAttribute('data-dragging')).toBe(true);
	await userEvent.keyboard('{Escape}');
	await frames();
	pointer('pointerup', document, start.clientX, start.clientY + 10);
	await frames();
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-14: перенос вниз сохраняет минуты и длительность', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8, 10), december(23, 9, 10));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canMove: true,
		onEventChange
	}));
	await dragBy(eventOf('ev'), 0, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8, 40), end: december(23, 9, 40) }
	);
});

test('SH-14: перенос вверх сохраняет минуты и длительность', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 10, 10), december(23, 11, 10));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canMove: true,
		onEventChange
	}));
	await dragBy(eventOf('ev'), 0, -27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 9, 40), end: december(23, 10, 40) }
	);
});

test('SH-14: в неделе событие переносится на другой день', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 10), december(23, 11));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(23),
		hours: 'work',
		events: [event],
		canMove: true,
		onEventChange
	}));
	const source = centerOf(eventOf('ev'));
	const targetColumn = dayColumnOf('2026-12-24').getBoundingClientRect();

	await dragBetween(eventOf('ev'), source, {
		clientX: targetColumn.left + targetColumn.width / 2,
		clientY: source.clientY
	});
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(24, 10), end: december(24, 11) }
	);
});

test('SH-14: в месяце перенос меняет только день', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 10), december(23, 12));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'month',
		defaultDate: december(23),
		events: [event],
		canMove: true,
		onEventChange
	}));
	const source = centerOf(eventOf('ev'));
	const targetCell = monthCellOf('2026-12-25').getBoundingClientRect();

	await dragBetween(eventOf('ev'), source, {
		clientX: targetCell.left + targetCell.width / 2,
		clientY: source.clientY
	});
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(25, 10), end: december(25, 12) }
	);
});

test('SH-14: в полосе перенос меняет только день', async () => {
	const event = makeEvent('ev', 'Смена', december(23, 10), december(25, 12));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(21),
		events: [event],
		canMove: true,
		onEventChange
	}));
	const dayWidth = dayColumnOf('2026-12-23').getBoundingClientRect().width;
	const element = eventOf('ev', query('[data-scheduler-strip]'));
	const rect = element.getBoundingClientRect();
	const start = { clientX: rect.left + dayWidth * 0.25, clientY: rect.top + rect.height / 2 };

	await dragBetween(element, start, {
		clientX: start.clientX + dayWidth,
		clientY: start.clientY
	});
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(24, 10), end: december(26, 12) }
	);
});

test('SH-14: за ссылку внутри события переносить можно', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 11));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canMove: true,
		onEventChange,
		renderEvent: () => (
			<span>
				<a
					href='#'
					onClick={(mouseEvent) => {
						mouseEvent.preventDefault();
					}}
				>Открыть</a>
			</span>
		)
	}));
	await dragBy(query('a', eventOf('ev')), 0, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8, 30), end: december(23, 11, 30) }
	);
});

test('SH-14: за кнопку и поле внутри события перенос не начинается', async () => {
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 11))],
		canMove: true,
		onEventChange,
		renderEvent: () => (
			<span>
				<button type='button'>Позвонить</button>
				<input aria-label='Комментарий'/>
			</span>
		)
	}));
	const element = eventOf('ev');
	const button = query('button', element);
	const input = query('input', element);
	const buttonStart = centerOf(button);

	pointer('pointerdown', button, buttonStart.clientX, buttonStart.clientY);
	pointer('pointermove', document, buttonStart.clientX, buttonStart.clientY + 27);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(element.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, buttonStart.clientX, buttonStart.clientY + 27);
	await frames();
	const inputStart = centerOf(input);

	pointer('pointerdown', input, inputStart.clientX, inputStart.clientY);
	pointer('pointermove', document, inputStart.clientX, inputStart.clientY + 27);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(element.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, inputStart.clientX, inputStart.clientY + 27);
	await frames();
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-15: нижний край растягивает событие по границе ячейки', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 10));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canResize: true,
		onEventChange
	}));
	await dragBy(query('[data-scheduler-edge="end"]', eventOf('ev')), 0, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8), end: december(23, 10, 30) }
	);
});

test('SH-15: верхний край растягивает событие по границе ячейки', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 10), december(23, 12));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canResize: true,
		onEventChange
	}));
	await dragBy(query('[data-scheduler-edge="start"]', eventOf('ev')), 0, -27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 9, 30), end: december(23, 12) }
	);
});

test('SH-15: нижний край не делает событие меньше одной ячейки', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 9));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canResize: true,
		onEventChange
	}));
	await dragBy(query('[data-scheduler-edge="end"]', eventOf('ev')), 0, -150);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8), end: december(23, 8, 30) }
	);
});

test('SH-15: верхний край не делает событие меньше одной ячейки', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 9));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canResize: true,
		onEventChange
	}));
	await dragBy(query('[data-scheduler-edge="start"]', eventOf('ev')), 0, 150);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8, 30), end: december(23, 9) }
	);
});

test('SH-15: сдвиг края без перехода на другую ячейку не вызывает onEventChange', async () => {
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 10))],
		canResize: true,
		onEventChange
	}));
	await dragBy(query('[data-scheduler-edge="end"]', eventOf('ev')), 0, 2);
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-15: в месяце правый край меняет день и сохраняет время', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 10), december(23, 12));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'month',
		defaultDate: december(23),
		events: [event],
		canResize: true,
		onEventChange
	}));
	const cellWidth = monthCellOf('2026-12-23').getBoundingClientRect().width;

	await dragBy(query('[data-scheduler-edge="end"]', eventOf('ev')), cellWidth * 0.75, 0);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 10), end: december(24, 12) }
	);
});

test('SH-15: в месяце левый край меняет день и сохраняет время', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 10), december(23, 12));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'month',
		defaultDate: december(23),
		events: [event],
		canResize: true,
		onEventChange
	}));
	const cellWidth = monthCellOf('2026-12-23').getBoundingClientRect().width;

	await dragBy(query('[data-scheduler-edge="start"]', eventOf('ev')), -cellWidth * 0.75, 0);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(22, 10), end: december(23, 12) }
	);
});

test('SH-15: в полосе правый край меняет день и сохраняет время', async () => {
	const event = makeEvent('ev', 'Смена', december(23, 10), december(24, 12));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(21),
		events: [event],
		canResize: true,
		onEventChange
	}));
	const dayWidth = dayColumnOf('2026-12-23').getBoundingClientRect().width;

	await dragBy(query('[data-scheduler-edge="end"]', eventOf('ev', query('[data-scheduler-strip]'))), dayWidth * 0.75, 0);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 10), end: december(25, 12) }
	);
});

test('SH-15: в полосе левый край меняет день и сохраняет время', async () => {
	const event = makeEvent('ev', 'Смена', december(23, 10), december(24, 12));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(21),
		events: [event],
		canResize: true,
		onEventChange
	}));
	const dayWidth = dayColumnOf('2026-12-23').getBoundingClientRect().width;

	await dragBy(query('[data-scheduler-edge="start"]', eventOf('ev', query('[data-scheduler-strip]'))), -dayWidth * 0.75, 0);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(22, 10), end: december(24, 12) }
	);
});

test('SH-15: у обрезанного края нет ручки', async () => {
	await render(scheduler({
		defaultView: 'day',
		hours: 'all',
		canResize: true,
		events: [
			makeEvent('cut-start', 'Встреча', december(22, 20), december(23, 10)),
			makeEvent('cut-end', 'Доставка', december(23, 20), december(24, 10))
		]
	}));
	const cutStart = eventOf('cut-start');
	const cutEnd = eventOf('cut-end');

	expect(cutStart.hasAttribute('data-cut-start')).toBe(true);
	expect(cutStart.querySelector('[data-scheduler-edge="start"]')).toBeNull();
	expect(cutStart.querySelector('[data-scheduler-edge="end"]')).not.toBeNull();
	expect(cutEnd.hasAttribute('data-cut-end')).toBe(true);
	expect(cutEnd.querySelector('[data-scheduler-edge="end"]')).toBeNull();
	expect(cutEnd.querySelector('[data-scheduler-edge="start"]')).not.toBeNull();
});

test('SH-16: при переносе событие бледнеет, копия показывает новое время, отпускание отдаёт изменение', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 9));
	const onEventChange = vi.fn();
	const onEventClick = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canMove: true,
		onEventChange,
		onEventClick
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 27);
	await frames();
	expect(element.hasAttribute('data-dragging')).toBe(true);
	expect(Number(getComputedStyle(element).opacity)).toBeLessThan(1);
	expect(copyElements().map((copy) => textOf(copy)).join(' ')).toContain('08:30 - 09:30');
	pointer('pointerup', document, start.clientX, start.clientY + 27);
	element.dispatchEvent(new MouseEvent('click', {
		bubbles: true,
		cancelable: true,
		clientX: start.clientX,
		clientY: start.clientY
	}));
	await frames();
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8, 30), end: december(23, 9, 30) }
	);
	expect(copyElements()).toHaveLength(0);
	expect(onEventClick).not.toHaveBeenCalled();
});

test('SH-16: отпускание на прежнем месте не вызывает onEventChange', async () => {
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true,
		onEventChange
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 10);
	await frames();
	pointer('pointermove', document, start.clientX, start.clientY);
	await frames();
	pointer('pointerup', document, start.clientX, start.clientY);
	await frames();
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-16: отпускание вне календаря не вызывает onEventChange', async () => {
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true,
		onEventChange
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 27);
	await frames();
	pointer('pointermove', document, 150, 2000);
	pointer('pointerup', document, 150, 2000);
	await frames();
	expect(onEventChange).not.toHaveBeenCalled();
	expect(copyElements()).toHaveLength(0);
});

test('SH-16: Esc отменяет перенос и нажатие после него не считается', async () => {
	const onEventChange = vi.fn();
	const onEventClick = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true,
		onEventChange,
		onEventClick
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 27);
	await frames();
	expect(copyElements().length).toBeGreaterThan(0);
	await userEvent.keyboard('{Escape}');
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(element.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, start.clientX, start.clientY + 27);
	element.dispatchEvent(new MouseEvent('click', {
		bubbles: true,
		cancelable: true,
		clientX: start.clientX,
		clientY: start.clientY
	}));
	await frames();
	expect(onEventChange).not.toHaveBeenCalled();
	expect(onEventClick).not.toHaveBeenCalled();
});

test('SH-17: до ответа onEventChange событие на новом месте и его не взять, после новых данных можно', async () => {
	const pending = deferred();
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 9));
	const onEventChange = vi.fn(() => pending.promise);
	const screen = await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canMove: true,
		onEventChange
	}));
	const originalTop = eventOf('ev').getBoundingClientRect().top;

	await dragBy(eventOf('ev'), 0, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8, 30), end: december(23, 9, 30) }
	);
	expect(Math.abs(eventOf('ev').getBoundingClientRect().top - originalTop - 27)).toBeLessThanOrEqual(2);
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 27);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(element.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, start.clientX, start.clientY + 27);
	await frames();
	expect(onEventChange).toHaveBeenCalledTimes(1);
	const moved = makeEvent('ev', 'Встреча', december(23, 8, 30), december(23, 9, 30));

	await screen.rerender(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [moved],
		canMove: true,
		onEventChange
	}));
	pending.resolve();
	await frames(5);
	expect(Math.abs(eventOf('ev').getBoundingClientRect().top - originalTop - 27)).toBeLessThanOrEqual(2);
	await dragBy(eventOf('ev'), 0, 27);
	expect(onEventChange).toHaveBeenCalledTimes(2);
	expect(onEventChange).toHaveBeenLastCalledWith(
		moved,
		{ start: december(23, 9), end: december(23, 10) }
	);
});

test('SH-17: Promise без новых данных возвращает событие на место', async () => {
	const pending = deferred();
	const onEventChange = vi.fn(() => pending.promise);

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true,
		onEventChange
	}));
	const originalTop = eventOf('ev').getBoundingClientRect().top;

	await dragBy(eventOf('ev'), 0, 27);
	expect(Math.abs(eventOf('ev').getBoundingClientRect().top - originalTop - 27)).toBeLessThanOrEqual(2);
	pending.resolve();
	await frames(5);
	await expect.poll(() => Math.abs(eventOf('ev').getBoundingClientRect().top - originalTop)).toBeLessThanOrEqual(2);
	expect(onEventChange).toHaveBeenCalledTimes(1);
});

test('SH-17: отклонённый Promise возвращает событие на место', async () => {
	const pending = deferred();
	const onEventChange = vi.fn(() => pending.promise);

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true,
		onEventChange
	}));
	const originalTop = eventOf('ev').getBoundingClientRect().top;

	await dragBy(eventOf('ev'), 0, 27);
	expect(Math.abs(eventOf('ev').getBoundingClientRect().top - originalTop - 27)).toBeLessThanOrEqual(2);
	pending.reject(new Error('Сбой'));
	await frames(5);
	await expect.poll(() => Math.abs(eventOf('ev').getBoundingClientRect().top - originalTop)).toBeLessThanOrEqual(2);
	expect(onEventChange).toHaveBeenCalledTimes(1);
});

test('SH-18: палец берёт событие удержанием 0,3 с', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 9));
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		canMove: true,
		onEventChange
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY, { pointerType: 'touch' });
	await wait(350);
	await frames();
	expect(copyElements().length).toBeGreaterThan(0);
	expect(element.hasAttribute('data-dragging')).toBe(true);
	pointer('pointermove', document, start.clientX, start.clientY + 27, { pointerType: 'touch' });
	await frames();
	pointer('pointerup', document, start.clientX, start.clientY + 27, { pointerType: 'touch' });
	await frames();
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{ start: december(23, 8, 30), end: december(23, 9, 30) }
	);
});

test('SH-18: палец без удержания не берёт событие, а обычный свайп прокручивает', async () => {
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true,
		onEventChange
	}));
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY, { pointerType: 'touch' });
	pointer('pointermove', document, start.clientX, start.clientY + 30, { pointerType: 'touch' });
	await frames();
	const touchMove = new TouchEvent('touchmove', { bubbles: true, cancelable: true });

	element.dispatchEvent(touchMove);
	expect(touchMove.defaultPrevented).toBe(false);
	expect(copyElements()).toHaveLength(0);
	expect(element.hasAttribute('data-dragging')).toBe(false);
	pointer('pointerup', document, start.clientX, start.clientY + 30, { pointerType: 'touch' });
	await frames();
	await wait(350);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-19: у нижнего края календаря прокрутка идёт сама', async () => {
	await render(scheduler({
		pageHeight: 300,
		defaultView: 'day',
		hours: 'all',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true
	}));
	const area = scroller();
	const element = eventOf('ev');
	const start = centerOf(element);

	pointer('pointerdown', element, start.clientX, start.clientY);
	pointer('pointermove', document, start.clientX, start.clientY + 10);
	await frames();
	const before = area.scrollTop;
	const rect = area.getBoundingClientRect();

	pointer('pointermove', document, rect.left + rect.width / 2, rect.bottom - 5);
	await expect.poll(() => area.scrollTop, { timeout: 1500 }).toBeGreaterThan(before);
	await userEvent.keyboard('{Escape}');
	pointer('pointerup', document, rect.left + rect.width / 2, rect.bottom - 5);
	await frames();
});

test('SD-5: timeZone, перенос возвращает верный момент', async () => {
	const event = makeEvent(
		'ev',
		'Встреча',
		new Date(Date.UTC(2026, 11, 23, 3)),
		new Date(Date.UTC(2026, 11, 23, 4))
	);
	const onEventChange = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		date: december(23),
		hours: 'work',
		timeZone: 'Asia/Yekaterinburg',
		events: [event],
		canMove: true,
		onEventChange
	}));
	expect(textOf(eventOf('ev'))).toContain('08:00 - 09:00');
	expectInColumn(eventOf('ev'), dayColumnOf('2026-12-23'), (8 - 6) * 54, 54);
	await dragBy(eventOf('ev'), 0, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(
		event,
		{
			start: new Date(Date.UTC(2026, 11, 23, 3, 30)),
			end: new Date(Date.UTC(2026, 11, 23, 4, 30))
		}
	);
});

test('SD-9: фон из getEventColor, текст чёрный или белый по читаемости', async () => {
	const events: readonly EventItem[] = [
		{ ...makeEvent('white', 'Встреча', december(23, 8), december(23, 9)), color: '#ffffff' },
		{ ...makeEvent('black', 'Звонок', december(23, 9), december(23, 10)), color: '#000000' },
		{ ...makeEvent('light', 'Доставка', december(23, 10), december(23, 11)), color: '#cfe8ff' },
		{ ...makeEvent('dark', 'Смена', december(23, 11), december(23, 12)), color: '#0b3d91' },
		{ ...makeEvent('faint', 'Отчёт', december(23, 12), december(23, 13)), color: 'rgb(0 0 0 / 0.2)' },
		{ ...makeEvent('dense', 'Обучение', december(23, 13), december(23, 14)), color: 'rgb(0 0 0 / 0.8)' }
	];

	await render(scheduler({ defaultView: 'day', hours: 'work', events }));
	const style = (key: string) => getComputedStyle(eventOf(key));

	expect(style('white').backgroundColor).toBe('rgb(255, 255, 255)');
	expect(style('white').color).toBe('oklch(0 0 0)');
	expect(style('black').backgroundColor).toBe('rgb(0, 0, 0)');
	expect(style('black').color).toBe('oklch(1 0 0)');
	expect(style('light').backgroundColor).toBe('rgb(207, 232, 255)');
	expect(style('light').color).toBe('oklch(0 0 0)');
	expect(style('dark').backgroundColor).toBe('rgb(11, 61, 145)');
	expect(style('dark').color).toBe('oklch(1 0 0)');
	expect(style('faint').color).toBe('oklch(0 0 0)');
	expect(style('dense').color).toBe('oklch(1 0 0)');
});

test('SD-11: клик и двойной клик по событию отдают событие и событие браузера', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 10));
	let clickEvent: EventItem | undefined;
	let doubleEvent: EventItem | undefined;
	let clickNative: ReactMouseEvent<HTMLElement> | undefined;
	let doubleNative: ReactMouseEvent<HTMLElement> | undefined;
	const onEventClick = vi.fn((item: EventItem, nativeEvent: ReactMouseEvent<HTMLElement>) => {
		clickEvent = item;
		clickNative = nativeEvent;
	});
	const onEventDoubleClick = vi.fn((item: EventItem, nativeEvent: ReactMouseEvent<HTMLElement>) => {
		doubleEvent = item;
		doubleNative = nativeEvent;
	});

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		onEventClick,
		onEventDoubleClick
	}));
	const element = eventOf('ev');

	await click(element, { x: 10, y: 10 });
	expect(onEventClick).toHaveBeenCalledOnce();
	expect(clickEvent).toBe(event);
	expect(clickNative?.type).toBe('click');
	expect(document.querySelector('[role="dialog"]')).toBeNull();
	await doubleClick(element, { x: 10, y: 10 });
	expect(onEventDoubleClick).toHaveBeenCalledOnce();
	expect(doubleEvent).toBe(event);
	expect(doubleNative?.type).toBe('dblclick');
});

test('SD-11: с onEventClick до события доходит Tab и Enter нажимает его', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 10));
	const onEventClick = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		onEventClick
	}));
	const element = eventOf('ev');

	for (let index = 0; index < 60 && document.activeElement !== element; index++) {
		await userEvent.tab();
	}

	expect(document.activeElement).toBe(element);
	await userEvent.keyboard('{Enter}');
	expect(onEventClick).toHaveBeenCalledOnce();
	expect(onEventClick.mock.lastCall?.[0]).toBe(event);
});

test('SD-12: ссылка, кнопка и поле внутри события не зовут обработчики события', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 16));
	const onEventClick = vi.fn();
	const onEventDoubleClick = vi.fn();
	const onEventDoubleClickButton = vi.fn();
	const onLinkClick = vi.fn();
	const onButtonClick = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		onEventClick,
		onEventDoubleClick,
		renderEvent: () => (
			<span>
				<a
					href='#'
					onClick={(mouseEvent) => {
						mouseEvent.preventDefault();
						onLinkClick();
					}}
				>Открыть</a>
				<button
					type='button'
					onClick={onButtonClick}
					onDoubleClick={onEventDoubleClickButton}
				>Позвонить</button>
				<input aria-label='Комментарий'/>
			</span>
		)
	}));
	const link = page.getByRole('link', { name: 'Открыть' });
	const button = page.getByRole('button', { name: 'Позвонить' });
	const input = page.getByRole('textbox', { name: 'Комментарий' });

	await userEvent.click(link);
	expect(onLinkClick).toHaveBeenCalledOnce();
	expect(onEventClick).not.toHaveBeenCalled();
	await userEvent.click(button);
	expect(onButtonClick).toHaveBeenCalledOnce();
	expect(onEventClick).not.toHaveBeenCalled();
	await userEvent.dblClick(button);
	expect(onEventDoubleClickButton).toHaveBeenCalledOnce();
	expect(onEventDoubleClick).not.toHaveBeenCalled();
	await userEvent.click(input);
	expect(document.activeElement).toBe(input.element());
	expect(onEventClick).not.toHaveBeenCalled();
	const eventRect = eventOf('ev').getBoundingClientRect();

	await click(eventOf('ev'), { x: eventRect.width / 2, y: 300 });
	expect(onEventClick).toHaveBeenCalledOnce();
});

test('SD-12: поля кита и окно внутри события остаются за ними', async () => {
	const onEventClick = vi.fn();
	const onSlotClick = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, 8), december(23, 16))],
		onEventClick,
		onSlotClick,
		renderEvent: () => (
			<>
				<DropDownList aria-label='Статус' items={['Новый']} getId={String} getText={String}/>
				<span data-check-control>флажок</span>
				<span
					onClick={(mouseEvent) => {
						mouseEvent.preventDefault();
					}}
				>своё</span>
				<div
					ref={(popover) => {
						popover?.showPopover();
					}}
					popover='manual'
				>окно</div>
				{createPortal(<div data-testid='outside'>Окно</div>, document.body)}
			</>
		)
	}));
	await userEvent.click(page.getByRole('combobox', { name: 'Статус' }));
	await userEvent.keyboard('{Escape}');
	await userEvent.click(page.getByText('флажок'));
	await userEvent.click(page.getByText('своё'));
	await userEvent.click(page.getByText('окно'));
	await userEvent.click(page.getByTestId('outside'));
	expect(onEventClick).not.toHaveBeenCalled();
	expect(onSlotClick).not.toHaveBeenCalled();
});

test('SD-13: в сетке нажатие по пустому месту отдаёт ячейку полчаса', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 10), december(23, 11));
	let clickNative: ReactMouseEvent<HTMLElement> | undefined;
	const onSlotClick = vi.fn((_slot: unknown, nativeEvent: ReactMouseEvent<HTMLElement>) => {
		clickNative = nativeEvent;
	});
	const onSlotDoubleClick = vi.fn();

	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [event],
		onSlotClick,
		onSlotDoubleClick
	}));
	await userEvent.click(eventOf('ev'));
	expect(onSlotClick).not.toHaveBeenCalled();
	const column = dayColumnOf('2026-12-23');
	const width = column.getBoundingClientRect().width;

	await click(column, { x: width / 2, y: 117 });
	expect(onSlotClick).toHaveBeenCalledExactlyOnceWith(
		{ start: december(23, 8), end: december(23, 8, 30) },
		expect.any(Object)
	);
	expect(clickNative?.type).toBe('click');
	await doubleClick(column, { x: width / 2, y: 144 });
	expect(onSlotDoubleClick).toHaveBeenCalledExactlyOnceWith(
		{ start: december(23, 8, 30), end: december(23, 9) },
		expect.any(Object)
	);
});

test('SD-13: в месяце нажатие по пустому месту отдаёт день', async () => {
	const onSlotClick = vi.fn();
	const onSlotDoubleClick = vi.fn();

	await render(scheduler({
		defaultView: 'month',
		defaultDate: december(23),
		onSlotClick,
		onSlotDoubleClick
	}));
	const firstCell = monthCellOf('2026-12-01');
	const firstRect = firstCell.getBoundingClientRect();

	await click(firstCell, { x: firstRect.width * 0.75, y: firstRect.height - 10 });
	expect(onSlotClick).toHaveBeenCalledExactlyOnceWith(
		{ start: december(1), end: december(2) },
		expect.any(Object)
	);
	const secondCell = monthCellOf('2026-12-02');
	const secondRect = secondCell.getBoundingClientRect();

	await doubleClick(secondCell, { x: secondRect.width * 0.75, y: secondRect.height - 10 });
	expect(onSlotDoubleClick).toHaveBeenCalledExactlyOnceWith(
		{ start: december(2), end: december(3) },
		expect.any(Object)
	);
});

test('SD-13: в полосе длинных событий нажатие по пустому месту отдаёт день', async () => {
	const onSlotClick = vi.fn();
	const onSlotDoubleClick = vi.fn();

	await render(scheduler({
		defaultView: 'week',
		defaultDate: december(21),
		events: [makeEvent('long', 'Смена', december(23, 10), december(24, 12))],
		onSlotClick,
		onSlotDoubleClick
	}));
	const firstCell = stripCellOf('2026-12-26');
	const firstRect = firstCell.getBoundingClientRect();

	await click(firstCell, { x: firstRect.width / 2, y: firstRect.height / 2 });
	expect(onSlotClick).toHaveBeenCalledExactlyOnceWith(
		{ start: december(26), end: december(27) },
		expect.any(Object)
	);
	const secondCell = stripCellOf('2026-12-27');
	const secondRect = secondCell.getBoundingClientRect();

	await doubleClick(secondCell, { x: secondRect.width / 2, y: secondRect.height / 2 });
	expect(onSlotDoubleClick).toHaveBeenCalledExactlyOnceWith(
		{ start: december(27), end: december(28) },
		expect.any(Object)
	);
});

test('SD-15: загрузка показывает спиннер поверх событий, шапка доступна', async () => {
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 10));
	const onEventClick = vi.fn();
	const onSlotClick = vi.fn();
	const onDateChange = vi.fn();
	const props: SchedulerTestProps = {
		date: december(23),
		view: 'day',
		hours: 'work',
		events: [event],
		onEventClick,
		onSlotClick,
		onDateChange
	};
	const screen = await render(scheduler({ ...props, loading: true }));

	expect(eventElements('ev')).toHaveLength(1);
	await expect.element(page.getByRole('status')).toBeVisible();
	const element = eventOf('ev');
	const rect = element.getBoundingClientRect();
	const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);

	expect(top?.closest('[data-scheduler-event]')).toBeNull();
	await userEvent.click(element, { position: { x: 20, y: 20 }, force: true });
	await userEvent.click(dayColumnOf('2026-12-23'), { position: { x: 100, y: 300 }, force: true });
	expect(onEventClick).not.toHaveBeenCalled();
	expect(onSlotClick).not.toHaveBeenCalled();
	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(onDateChange).toHaveBeenCalledExactlyOnceWith(december(24));
	await screen.rerender(scheduler({ ...props, loading: false }));
	await click(eventOf('ev'), { x: 10, y: 10 });
	expect(onEventClick).toHaveBeenCalledOnce();
});

test('SD-16: линия времени в дне и неделе по видимым часам', async () => {
	const screen = await render(scheduler({ view: 'day', date: december(23), hours: 'work' }));

	const line = nowLine();

	if (!line) {
		throw new Error('Не найдена линия текущего времени');
	}

	const expected = (12 - 6) * 54;
	const columnRect = dayColumnOf('2026-12-23').getBoundingClientRect();
	const lineRect = line.getBoundingClientRect();

	expect(Math.abs(lineRect.top + lineRect.height / 2 - columnRect.top - expected)).toBeLessThanOrEqual(2);
	await screen.rerender(scheduler({
		view: 'day',
		date: december(23),
		hours: 'work',
		workDayStart: 14,
		workDayEnd: 21
	}));
	expect(nowLine()).toBeNull();
	await screen.rerender(scheduler({ view: 'week', date: december(23), hours: 'work' }));

	const weekLine = nowLine();

	expect(weekLine).not.toBeNull();
	const dayRect = dayColumnOf('2026-12-23').getBoundingClientRect();
	const weekLineRect = weekLine?.getBoundingClientRect() ?? new DOMRect();

	expect(Math.abs(weekLineRect.top + weekLineRect.height / 2 - dayRect.top - expected)).toBeLessThanOrEqual(2);
	await screen.rerender(scheduler({ view: 'week', date: december(10), hours: 'work' }));
	expect(nowLine()).toBeNull();
	await screen.rerender(scheduler({ view: 'month', date: december(23), hours: 'work' }));
	expect(nowLine()).toBeNull();
});

test('SD-16: линия времени сдвигается сама раз в минуту', async () => {
	vi.useFakeTimers({
		toFake: ['Date', 'setInterval', 'clearInterval'],
		now: new Date(2026, 11, 23, 12)
	});
	await render(scheduler({ defaultView: 'day', hours: 'work' }));
	const columnRect = dayColumnOf('2026-12-23').getBoundingClientRect();
	const beforeLine = nowLine()?.getBoundingClientRect();

	if (!beforeLine) {
		throw new Error('Не найдена линия текущего времени');
	}

	expect(Math.abs(beforeLine.top + beforeLine.height / 2 - columnRect.top - (12 - 6) * 54)).toBeLessThanOrEqual(2);
	const before = beforeLine.top;

	vi.advanceTimersByTime(59_000);
	await frames();
	expect(nowLine()?.getBoundingClientRect().top).toBe(before);
	vi.advanceTimersByTime(1000);
	await frames();
	expect(nowLine()?.getBoundingClientRect().top ?? 0).toBeGreaterThan(before);
	vi.advanceTimersByTime(59 * 60_000);
	await frames();
	const after = nowLine()?.getBoundingClientRect();
	const dayRect = dayColumnOf('2026-12-23').getBoundingClientRect();

	expect(after).toBeTruthy();
	expect(Math.abs((after?.top ?? 0) + (after?.height ?? 0) / 2 - dayRect.top - (13 - 6) * 54)).toBeLessThanOrEqual(2);
});

test('SH-4: в событии на полчаса название и время в одну строку', async () => {
	const events = [makeEvent('ev', 'Встреча', december(23, 8), december(23, 8, 30))];
	const layout = (view: 'day' | 'week', pageWidth: number) => scheduler({ view, pageWidth, hours: 'work', events });
	const { rerender } = await render(layout('day', 1000));
	const lines = [...eventOf('ev').querySelectorAll('div')].filter((element) => element.childElementCount === 0);

	expect(lines.map(textOf)).toEqual(['Встреча', '08:00 - 08:30']);
	expect(new Set(lines.map((line) => line.getBoundingClientRect().top)).size).toBe(1);

	// в узком дне строка обрезается, а не переносится
	await rerender(layout('week', 500));
	const [name, time] = [...eventOf('ev').querySelectorAll('div')].filter((element) => element.childElementCount === 0);

	expect(time?.getClientRects()[0]?.top).toBe(name?.getClientRects()[0]?.top);
});

test('SH-8: нажатие на число не считается нажатием на пустое место', async () => {
	const onSlotClick = vi.fn();

	await render(scheduler({ defaultView: 'month', onSlotClick }));
	await userEvent.click(query('button', monthCellOf('2026-12-24')));
	expect(titleText()).toBe('четверг, 24 декабря 2026 г.');
	expect(onSlotClick).not.toHaveBeenCalled();
});

test('SH-10: сетка, которая открылась спрятанной, показывает рабочие часы', async () => {
	const layout = (display: string) => <div style={{ display }}>{scheduler({ defaultView: 'day', pageHeight: 500 })}</div>;
	const { rerender } = await render(layout('none'));

	await rerender(layout('block'));
	await frames();
	expectTopTime(0, 6);
});

test('SH-11: при прокрутке к событию оно не прячется под шапку', async () => {
	await render(scheduler({
		pageHeight: 400,
		defaultView: 'day',
		events: [makeEvent('ev', 'Встреча', december(23, 3), december(23, 4))],
		onEventClick: vi.fn()
	}));
	// так фокус прокручивают Safari и Firefox, Chrome ставит событие по центру
	eventOf('ev').scrollIntoView({ block: 'nearest' });
	await frames();
	expect(eventOf('ev').getBoundingClientRect().top).toBeGreaterThanOrEqual(head().getBoundingClientRect().bottom);
});

test('SH-14: в недоступной части формы событие не перенести', async () => {
	const onEventChange = vi.fn();
	const events = [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))];

	await render(
		<fieldset disabled>{scheduler({ defaultView: 'day', hours: 'work', events, canMove: true, onEventChange })}</fieldset>
	);
	await dragBy(eventOf('ev'), 0, 54);
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-14: начало не уходит выше первой видимой строки', async () => {
	const onEventChange = vi.fn();
	const events = [makeEvent('ev', 'Встреча', december(23, 7, 10), december(23, 8))];

	await render(scheduler({ defaultView: 'day', hours: 'work', events, canMove: true, onEventChange }));
	await dragBy(eventOf('ev'), 0, -150);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(events[0], { start: december(23, 6, 10), end: december(23, 7) });
});

test('SH-14: событие, время которого страница сменила во время переноса, не меняется', async () => {
	const onEventChange = vi.fn();
	const layout = (hour: number) => scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Встреча', december(23, hour), december(23, hour + 1))],
		canMove: true,
		onEventChange
	});
	const { rerender } = await render(layout(8));
	const { clientX, clientY } = centerOf(eventOf('ev'));

	pointer('pointerdown', eventOf('ev'), clientX, clientY);
	pointer('pointermove', document, clientX, clientY + 54);
	await rerender(layout(12));
	pointer('pointerup', document, clientX, clientY + 54);
	await frames();
	expect(onEventChange).not.toHaveBeenCalled();
	expect(copyElements()).toHaveLength(0);
});

test('SH-15: в сетке край остаётся в своём дне', async () => {
	const onEventChange = vi.fn();
	const events = [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))];

	await render(scheduler({ defaultView: 'week', hours: 'work', events, canResize: true, onEventChange }));
	await dragBy(query('[data-scheduler-edge="end"]', eventOf('ev')), 200, 27);
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(events[0], { start: december(23, 8), end: december(23, 9, 30) });
});

test('SD-15: при загрузке до событий не дойти клавишей Tab', async () => {
	const events = [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))];

	await render(scheduler({ defaultView: 'day', hours: 'work', events, loading: true, onEventClick: vi.fn() }));
	eventOf('ev').focus();
	expect(document.activeElement).not.toBe(eventOf('ev'));
});

test('SD-16: в неделе линия времени только в сегодняшнем столбце', async () => {
	await render(scheduler({ defaultView: 'week' }));
	expect(queryAll('[data-scheduler-now]')).toHaveLength(1);
	expect(dayColumnOf('2026-12-23').contains(nowLine())).toBe(true);
});

/** Насколько копия не совпала с ячейкой по горизонтали. */
const expectCopyInCell = (cell: Element) => {
	const copy = pick(copyElements(), 0).getBoundingClientRect();
	const { left, right, top, bottom } = cell.getBoundingClientRect();

	expect(Math.abs(copy.left - left)).toBeLessThanOrEqual(4);
	expect(Math.abs(copy.right - right)).toBeLessThanOrEqual(4);
	expect(copy.top).toBeGreaterThanOrEqual(top);
	expect(copy.top).toBeLessThan(bottom);
};

test('SH-16: в месяце и в полосе копия лежит на новом дне', async () => {
	const month = await render(scheduler({
		defaultView: 'month',
		events: [makeEvent('ev', 'Встреча', december(15, 8), december(15, 9))],
		canMove: true
	}));
	const from = centerOf(eventOf('ev'));
	const to = centerOf(monthCellOf('2026-12-24'));

	pointer('pointerdown', eventOf('ev'), from.clientX, from.clientY);
	pointer('pointermove', document, to.clientX, to.clientY);
	await frames();
	expectCopyInCell(monthCellOf('2026-12-24'));
	pointer('pointerup', document, to.clientX, to.clientY);
	await month.unmount();

	await render(scheduler({
		defaultView: 'week',
		events: [makeEvent('ev', 'Ремонт', december(22), december(23))],
		canMove: true
	}));
	const start = centerOf(eventOf('ev'));
	const end = centerOf(stripCellOf('2026-12-25'));

	pointer('pointerdown', eventOf('ev'), start.clientX, start.clientY);
	pointer('pointermove', document, end.clientX, end.clientY);
	await frames();
	expectCopyInCell(stripCellOf('2026-12-25'));
	pointer('pointerup', document, end.clientX, end.clientY);
});

test('SH-16: копия длинного события в том же ряду, что и само событие', async () => {
	const many = Array.from({ length: 8 }, (_, index) => makeEvent(`e${String(index)}`, 'Ремонт', december(21), december(23)));

	await render(scheduler({ defaultView: 'week', events: many, canMove: true }));
	eventOf('e6').scrollIntoView({ block: 'nearest' });
	await frames();
	const { clientX, clientY } = centerOf(eventOf('e6'));
	const strip = query('[data-scheduler-strip]').getBoundingClientRect();

	expect(clientY).toBeGreaterThan(strip.top);
	expect(clientY).toBeLessThan(strip.bottom);

	pointer('pointerdown', eventOf('e6'), clientX, clientY);
	pointer('pointermove', document, clientX + 150, clientY);
	await frames();
	expect(pick(copyElements(), 0).getBoundingClientRect().top).toBeCloseTo(eventOf('e6').getBoundingClientRect().top, 0);
	pointer('pointerup', document, clientX + 150, clientY);
});

test('SH-14: начало не уходит ниже последней видимой строки', async () => {
	const onEventChange = vi.fn();
	const events = [makeEvent('ev', 'Встреча', december(23, 18), december(23, 19))];

	await render(scheduler({ defaultView: 'day', hours: 'work', pageHeight: 1000, events, canMove: true, onEventChange }));
	const { left, top } = eventOf('ev').getBoundingClientRect();

	await dragBetween(eventOf('ev'), { clientX: left + 50, clientY: top + 3 }, {
		clientX: left + 50,
		clientY: root().getBoundingClientRect().bottom - 1
	});
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(events[0], { start: december(23, 20, 30), end: december(23, 21, 30) });
});

test('SH-14: событие, которое началось до видимых часов, остаётся на виду', async () => {
	const onEventChange = vi.fn();
	const events = [makeEvent('ev', 'Встреча', december(23, 5), december(23, 7))];

	await render(scheduler({ defaultView: 'day', hours: 'work', events, canMove: true, onEventChange }));
	const { left, bottom } = eventOf('ev').getBoundingClientRect();

	await dragBetween(eventOf('ev'), { clientX: left + 50, clientY: bottom - 3 }, {
		clientX: left + 50,
		clientY: head().getBoundingClientRect().top + 2
	});
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(events[0], { start: december(23, 4, 30), end: december(23, 6, 30) });
});

test('SH-14: видимые часы сменились во время переноса, событие встаёт под указатель', async () => {
	const onEventChange = vi.fn();
	const event = makeEvent('ev', 'Встреча', december(23, 8), december(23, 9));
	const layout = (...more: EventItem[]) => scheduler({
		defaultView: 'day',
		hours: 'events',
		events: [event, makeEvent('late', 'Поздняя', december(23, 15), december(23, 16)), ...more],
		canMove: true,
		onEventChange
	});
	const { rerender } = await render(layout());
	const { clientX, clientY } = centerOf(eventOf('ev'));

	pointer('pointerdown', eventOf('ev'), clientX, clientY);
	pointer('pointermove', document, clientX, clientY + 27);
	await rerender(layout(makeEvent('early', 'Ранняя', december(23, 5), december(23, 6))));
	await frames();
	// центр ячеек 11:00-12:00 в новой сетке
	const y = dayColumnOf('2026-12-23').getBoundingClientRect().top + (11 - 5) * 54 + 27;

	pointer('pointermove', document, clientX, y);
	pointer('pointerup', document, clientX, y);
	await frames();
	expect(onEventChange).toHaveBeenCalledExactlyOnceWith(event, { start: december(23, 11), end: december(23, 12) });
});

test('SH-16: новое нажатие обрывает перенос, у которого потерялось отпускание', async () => {
	const onEventChange = vi.fn();
	const events = [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))];

	await render(scheduler({ defaultView: 'day', hours: 'work', events, canMove: true, onEventChange }));
	const { clientX, clientY } = centerOf(eventOf('ev'));

	pointer('pointerdown', eventOf('ev'), clientX, clientY);
	pointer('pointermove', document, clientX, clientY + 54);
	await frames();
	expect(copyElements()).toHaveLength(1);
	pointer('pointerdown', eventOf('ev'), clientX, clientY);
	pointer('pointerup', document, clientX, clientY);
	await frames();
	expect(copyElements()).toHaveLength(0);
	expect(onEventChange).not.toHaveBeenCalled();
});

test('SH-16: после контекстного меню событие не едет за мышью', async () => {
	const events = [makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))];

	await render(scheduler({ defaultView: 'day', hours: 'work', events, canMove: true }));
	const { clientX, clientY } = centerOf(eventOf('ev'));

	pointer('pointerdown', eventOf('ev'), clientX, clientY, { ctrlKey: true });
	eventOf('ev').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
	pointer('pointermove', document, clientX, clientY + 54);
	await frames();
	expect(copyElements()).toHaveLength(0);
	pointer('pointerup', document, clientX, clientY + 54);
});

test('SH-10: месяц и повестка открываются с начала, и при листании тоже', async () => {
	const many = Array.from({ length: 30 }, (_, index) =>
		makeEvent(`e${String(index)}`, 'Встреча', december(23, 8, index), december(23, 9, index)));

	await render(scheduler({ defaultView: 'week', pageHeight: 400, events: many }));
	expect(scroller().scrollTop).toBeGreaterThan(0);

	for (const view of ['Месяц', 'Повестка']) {
		await userEvent.click(page.getByRole('button', { name: view }));
		expect(scroller().scrollTop).toBe(0);
		scroller().scrollTop = 200;
	}

	await userEvent.click(page.getByRole('button', { name: 'Месяц' }));
	scroller().scrollTop = 200;
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(scroller().scrollTop).toBe(0);
});

test('SH-11: в месяце и повестке событие тоже не прячется под шапку', async () => {
	const many = Array.from({ length: 30 }, (_, index) =>
		makeEvent(`e${String(index)}`, 'Встреча', december(23, 8, index), december(23, 9, index)));

	for (const view of ['month', 'agenda'] as const) {
		const { unmount } = await render(scheduler({ defaultView: view, pageHeight: 400, events: many }));

		scroller().scrollTop = scroller().scrollHeight;
		await frames();
		eventOf('e2').scrollIntoView({ block: 'nearest' });
		await frames();
		// в повестке закреплены ячейки шапки, а не строка
		const sticky = document.querySelector('[data-scheduler-head] th') ?? query('[data-scheduler-head]');

		expect(eventOf('e2').getBoundingClientRect().top).toBeGreaterThanOrEqual(sticky.getBoundingClientRect().bottom);
		await unmount();
	}
});

test('SH-6: в низком календаре полоса занимает не больше части высоты', async () => {
	const many = Array.from({ length: 12 }, (_, index) => makeEvent(`e${String(index)}`, 'Ремонт', december(21), december(24)));

	await render(scheduler({ pageHeight: 300, pageWidth: 390, defaultView: 'week', hours: 'work', events: many }));
	await frames();
	expect(scroller().clientHeight - head().getBoundingClientRect().height).toBeGreaterThanOrEqual(2 * 27);
});

test('SH-19: вверх сетка едет от нижнего края шапки, а перенос в полосе её не прокручивает', async () => {
	const long = Array.from({ length: 3 }, (_, index) => makeEvent(`l${String(index)}`, 'Ремонт', december(21), december(24)));

	await render(scheduler({
		pageHeight: 500,
		defaultView: 'week',
		events: [...long, makeEvent('ev', 'Встреча', december(23, 8), december(23, 9))],
		canMove: true
	}));
	const before = scroller().scrollTop;
	const drag = async (key: string, y: number) => {
		const { clientX, clientY } = centerOf(eventOf(key));

		pointer('pointerdown', eventOf(key), clientX, clientY);
		pointer('pointermove', document, clientX + 10, y);
		await frames(10);
		await userEvent.keyboard('{Escape}');
		pointer('pointerup', document, clientX, y);
	};

	await drag('l1', centerOf(eventOf('l1')).clientY);
	expect(scroller().scrollTop).toBe(before);
	await drag('ev', head().getBoundingClientRect().bottom + 5);
	expect(scroller().scrollTop).toBeLessThan(before);
});

test('SD-17: между событием и линиями сетки зазор, а у продолжения на другом дне его нет', async () => {
	await render(scheduler({
		defaultView: 'week',
		hours: 'all',
		pageWidth: 1200,
		events: [
			makeEvent('a', 'Встреча', december(23, 8), december(23, 9)),
			makeEvent('b', 'Звонок', december(23, 9), december(23, 10)),
			makeEvent('short', 'Созвон', december(23, 10), december(23, 10, 30)),
			makeEvent('night', 'Смена', december(23, 22), december(24, 6)),
			makeEvent('long', 'Ремонт', december(22), december(23)),
			makeEvent('cut', 'Отпуск', december(18), december(22))
		]
	}));
	const day = dayColumnOf('2026-12-23').getBoundingClientRect();
	const next = dayColumnOf('2026-12-24').getBoundingClientRect();
	const rectOf = (key: string) => eventOf(key).getBoundingClientRect();
	const [evening, morning] = eventElements('night').map((piece) => piece.getBoundingClientRect()) as [DOMRect, DOMRect];

	// слева и сверху ещё линия в 1px
	expect(rectOf('a').left - day.left).toBeCloseTo(4, 0);
	expect(day.right - rectOf('a').right).toBeCloseTo(3, 0);
	expect(rectOf('a').top - (day.top + 8 * 54)).toBeCloseTo(4, 0);
	expect(rectOf('b').top - rectOf('a').bottom).toBeCloseTo(7, 0);
	// событию в полчаса нужно место для строки текста
	expect(rectOf('short').height).toBeCloseTo(24, 0);
	expect(day.bottom - evening.bottom).toBeCloseTo(0, 0);
	expect(morning.top - next.top).toBeCloseTo(0, 0);
	expect(rectOf('long').left - stripCellOf('2026-12-22').getBoundingClientRect().left).toBeCloseTo(4, 0);
	expect(rectOf('cut').left - stripCellOf('2026-12-21').getBoundingClientRect().left).toBeCloseTo(0, 0);
	expect(rectOf('cut').top - query('[data-scheduler-strip]').getBoundingClientRect().top).toBeCloseTo(4, 0);
});

test('SH-15: край не больше четверти события, иначе короткое не перенести пальцем', async () => {
	await render(scheduler({
		defaultView: 'day',
		hours: 'work',
		events: [makeEvent('ev', 'Созвон', december(23, 8), december(23, 8, 30))],
		canMove: true,
		canResize: true
	}));
	const edge = query('[data-scheduler-edge]');

	// такой край ставит `pointer: coarse`
	edge.style.setProperty('--scheduler-edge-size', '12px');
	expect(edge.offsetHeight).toBeLessThanOrEqual(eventOf('ev').offsetHeight / 4 + 1);
});

test('SH-9: длинное название в узкой повестке обрезается, а не растягивает её', async () => {
	await render(scheduler({
		defaultView: 'agenda',
		pageWidth: 360,
		events: [
			makeEvent('words', 'Осмотр машины после ремонта кузова и выдача ключей новому владельцу', december(23, 8), december(23, 9)),
			makeEvent('solid', 'Осмотр'.repeat(20), december(23, 10), december(23, 11))
		]
	}));
	await frames();
	expect(scroller().scrollWidth).toBe(scroller().clientWidth);
	expect(eventOf('solid').getBoundingClientRect().right).toBeLessThanOrEqual(scroller().getBoundingClientRect().right);
	expect(eventOf('words').getBoundingClientRect().width).toBeGreaterThan(100);
});

test('SH-6: событие без начала или конца, которое видно меньше суток, лежит в сетке', async () => {
	const events = [
		makeEvent('no-start', 'Встреча', null, december(23, 10)),
		makeEvent('no-end', 'Доставка', december(23, 14), null),
		makeEvent('no-both', 'Ремонт', null, null)
	];
	const { rerender } = await render(scheduler({ view: 'day', hours: 'all', events }));

	expectInColumn(eventOf('no-start'), dayColumnOf('2026-12-23'), 0, 10 * 54);
	expectInColumn(eventOf('no-end'), dayColumnOf('2026-12-23'), 14 * 54, 10 * 54);
	expect(eventOf('no-start').hasAttribute('data-cut-start')).toBe(true);
	expect(eventOf('no-end').hasAttribute('data-cut-end')).toBe(true);
	expect(eventOf('no-both').closest('[data-scheduler-strip]')).toBeTruthy();

	// в неделе те же события видны дольше суток
	await rerender(scheduler({ view: 'week', hours: 'all', events }));
	expect(eventOf('no-start').closest('[data-scheduler-strip]')).toBeTruthy();
	expect(eventOf('no-end').closest('[data-scheduler-strip]')).toBeTruthy();
});

test('SD-6: событие без начала учитывается в часах по событиям', async () => {
	await render(scheduler({
		defaultView: 'day',
		hours: 'events',
		events: [makeEvent('no-start', 'Встреча', null, december(23, 6))]
	}));
	expect(queryAll('[data-scheduler-hour]')).toHaveLength(6);
});
