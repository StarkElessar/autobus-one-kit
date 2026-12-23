import '#styles/tokens.css';

import type { MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { DropDownList } from '#components/drop-down-list';
import { applyTheme } from '#storybook/themes';

import { getTimelineRange, Timeline, type TimelineProps, type TimelineSlot } from '.';

interface Bus {
	id: string;
	title: string;
	driver: string;
	group: string;
}

interface Trip {
	id: string;
	title: string;
	bus: string | null;
	start: Date | null;
	end: Date | null;
	color?: string | undefined;
}

const base = new Date(2026, 11, 23);
const noEvents: readonly Trip[] = [];
const defaultRows: readonly Bus[] = [
	{ id: 'bus-1', title: 'Автобус 101', driver: 'Анна', group: 'main' },
	{ id: 'bus-2', title: 'Автобус 102', driver: 'Борис', group: 'main' },
	{ id: 'bus-3', title: 'Автобус 103', driver: 'Вера', group: 'main' }
];

const december = (day: number, hours = 0, minutes = 0) => new Date(2026, 11, day, hours, minutes);

const makeTrip = (
	id: string,
	title: string,
	bus: string | null,
	start: Date | null,
	end: Date | null
): Trip => ({ id, title, bus, start, end });

const getRowKey = (row: Bus) => row.id;
const renderRow = (row: Bus) => <span>{row.title}</span>;
const getEventKey = (item: Trip) => item.id;
const getEventTitle = (item: Trip) => item.title;
const getStart = (item: Trip) => item.start;
const getEnd = (item: Trip) => item.end;
const getEventRow = (item: Trip) => item.bus;

const timeline = (props: Partial<TimelineProps<Trip, Bus>> = {}) => (
	<div
		data-testid='page'
		style={{ width: 1000, height: 500, display: 'flex', flexDirection: 'column' }}
	>
		<Timeline<Trip, Bus>
			rows={defaultRows}
			getRowKey={getRowKey}
			renderRow={renderRow}
			getEventKey={getEventKey}
			getEventTitle={getEventTitle}
			getStart={getStart}
			getEnd={getEnd}
			getEventRow={getEventRow}
			events={noEvents}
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

function pick<T>(items: readonly T[], index: number): T {
	const item = items[index];

	if (item === undefined) {
		throw new Error(`Не найден элемент с номером ${String(index)}`);
	}

	return item;
}

const textOf = (element: Element): string => element.textContent;
const ownText = (element: Element | null): string => element ? textOf(element) : '';

const scroller = () => query('[data-timeline-scroller]');
const rowElements = () => [...document.querySelectorAll<HTMLElement>('[data-timeline-row]')];
const rowOf = (key: string | number) => query(`[data-timeline-row="${String(key)}"]`);
const rowHeadOf = (row: HTMLElement) => query('[data-timeline-row-head]', row);
const trackOf = (row: HTMLElement) => query('[data-timeline-track]', row);
const eventOf = (key: string | number) => query(`[data-timeline-event="${String(key)}"]`);
const eventElements = () => [...document.querySelectorAll<HTMLElement>('[data-timeline-event]')];
const columns = () => [...document.querySelectorAll<HTMLElement>('[data-timeline-column]')];
const columnAt = (index: number) => pick(columns(), index);
const hourLabels = () => columns()
	.map((column) => {
		const label = column.querySelector<HTMLElement>('[data-timeline-label]');

		return label ? textOf(label).trim() : '';
	})
	.filter((text) => text !== '');
const dateTexts = () => [...document.querySelectorAll<HTMLElement>('[data-timeline-date]')]
	.map((element) => textOf(element).trim());
const titleButton = () => query('[data-schedule-title]');
const titleText = () => textOf(titleButton()).trim();
const footer = () => document.querySelector<HTMLElement>('[data-timeline-footer]');
const emptyState = () => document.querySelector<HTMLElement>('[data-timeline-empty]');

const hourRange = (from: number, to: number) =>
	Array.from(
		{ length: to - from },
		(_, index) => `${String(from + index).padStart(2, '0')}:00`
	);

const expectSpan = (element: Element, track: Element, from: number, to: number, total: number) => {
	const rect = element.getBoundingClientRect();
	const trackRect = track.getBoundingClientRect();

	const start = rect.left - trackRect.left - trackRect.width * from / total;
	const end = trackRect.left + trackRect.width * to / total - rect.right;

	// с зазором до линий сетки
	expect(start).toBeGreaterThanOrEqual(-1);
	expect(start).toBeLessThanOrEqual(5);
	expect(end).toBeGreaterThanOrEqual(-1);
	expect(end).toBeLessThanOrEqual(4);
};

const expectNowAt = (line: Element, track: Element, from: number, total: number) => {
	const rect = line.getBoundingClientRect();
	const trackRect = track.getBoundingClientRect();
	const center = rect.left + rect.width / 2;

	expect(Math.abs(center - trackRect.left - trackRect.width * from / total)).toBeLessThanOrEqual(1.5);
};

const click = (element: Element, position: { x: number; y: number }) =>
	userEvent.click(element, { position });

const doubleClick = (element: Element, position: { x: number; y: number }) =>
	userEvent.dblClick(element, { position });

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const textRectOf = (element: Element, text: string): DOMRect => {
	const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
	let node = walker.nextNode();

	while (node && !String(node.textContent).includes(text)) {
		node = walker.nextNode();
	}

	if (!node) {
		throw new Error(`Не найден текст: ${text}`);
	}

	const range = document.createRange();

	range.selectNodeContents(node);

	return range.getBoundingClientRect();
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

test('SD-1: без date и view показывает сегодня и первый вид из views', async () => {
	await render(timeline({ defaultDate: undefined, views: ['week', 'day'] }));
	expect(titleText()).toBe('21.12.2026 - 27.12.2026');
});

test('SD-1: defaultDate и defaultView хранит сам компонент и сам листает дату', async () => {
	await render(timeline({ defaultDate: december(10, 15, 30), defaultView: 'month' }));
	expect(titleText()).toBe('Декабрь 2026');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('Январь 2027');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('Декабрь 2026');
});

test('SD-1: управляемая дата не меняется сама, наружу приходит начало дня', async () => {
	const onDateChange = vi.fn();

	await render(timeline({
		date: december(23, 18, 45),
		view: 'day',
		onDateChange
	}));
	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(onDateChange).toHaveBeenCalledExactlyOnceWith(december(24));
	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
});

test('SD-1: управляемый вид не меняется без страницы', async () => {
	const onViewChange = vi.fn();
	const screen = await render(timeline({ view: 'week', onViewChange }));

	expect(titleText()).toBe('21.12.2026 - 27.12.2026');
	await userEvent.click(page.getByRole('button', { name: 'День' }));
	expect(onViewChange).toHaveBeenCalledExactlyOnceWith('day');
	expect(titleText()).toBe('21.12.2026 - 27.12.2026');
	await screen.rerender(timeline({ view: 'day', onViewChange }));
	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
});

test('SD-1: неверная дата показывает сегодня, тот же день страницу не беспокоит', async () => {
	const onDateChange = vi.fn();

	await render(timeline({ date: new Date(NaN), view: 'day', onDateChange }));
	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(onDateChange).toHaveBeenCalledExactlyOnceWith(december(24));
});

test('SD-1: «Сегодня» в сегодняшнем дне страницу не беспокоит', async () => {
	const onDateChange = vi.fn();

	await render(timeline({ date: december(23, 15), onDateChange }));
	await userEvent.click(page.getByRole('button', { name: 'Сегодня' }));
	expect(onDateChange).not.toHaveBeenCalled();
});

test('SD-2: день листается на сутки, Сегодня возвращает текущий день', async () => {
	await render(timeline({ defaultDate: december(20), view: 'day' }));
	expect(titleText()).toBe('воскресенье, 20 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('понедельник, 21 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('воскресенье, 20 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Сегодня' }));
	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
});

test('SD-2: неделя листается с понедельника', async () => {
	await render(timeline({ defaultDate: december(23), defaultView: 'week' }));
	expect(titleText()).toBe('21.12.2026 - 27.12.2026');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('28.12.2026 - 03.01.2027');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('14.12.2026 - 20.12.2026');
});

test('SD-2: месяц листается на месяц через границу года', async () => {
	await render(timeline({ defaultDate: new Date(2027, 0, 31), defaultView: 'month' }));
	expect(titleText()).toBe('Январь 2027');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(titleText()).toBe('Февраль 2027');
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(titleText()).toBe('Январь 2027');
});

test('SD-2: список views задаёт кнопки видов, при одном виде их нет', async () => {
	const screen = await render(timeline({ views: ['day', 'week'] }));

	expect(page.getByRole('button', { name: 'День' }).elements()).toHaveLength(1);
	expect(page.getByRole('button', { name: 'Неделя' }).elements()).toHaveLength(1);
	expect(page.getByRole('button', { name: 'Месяц' }).elements()).toHaveLength(0);
	await screen.rerender(timeline({ views: ['day'], defaultView: 'day' }));
	expect(page.getByRole('button', { name: 'День' }).elements()).toHaveLength(0);
	expect(page.getByRole('button', { name: 'Неделя' }).elements()).toHaveLength(0);
	expect(page.getByRole('button', { name: 'Месяц' }).elements()).toHaveLength(0);
});

test('SD-3: название периода для дня, недели и месяца', async () => {
	const screen = await render(timeline({ date: december(23), view: 'day' }));

	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
	await screen.rerender(timeline({ date: december(23), view: 'week' }));
	expect(titleText()).toBe('21.12.2026 - 27.12.2026');
	await screen.rerender(timeline({ date: december(23), view: 'month' }));
	expect(titleText()).toBe('Декабрь 2026');
});

test('SD-3: выбор в календаре меняет дату и закрывает календарь', async () => {
	const onDateChange = vi.fn();

	await render(timeline({ defaultDate: december(23), defaultView: 'day', onDateChange }));
	await userEvent.click(titleButton());
	const day25 = page.getByRole('button', { name: /^пятница, 25 декабря/ });

	await expect.element(day25).toBeVisible();
	await userEvent.click(day25);
	expect(onDateChange).toHaveBeenCalledExactlyOnceWith(december(25));
	expect(titleText()).toBe('пятница, 25 декабря 2026 г.');
	await expect.poll(() => document.querySelector('[role="grid"]')).toBeNull();
});

test('SD-3: в месяце календарь выбирает месяц', async () => {
	await render(timeline({ defaultView: 'month' }));
	await userEvent.click(page.getByRole('button', { name: 'Декабрь 2026' }));
	await userEvent.click(page.getByText('мар', { exact: true }));
	await expect.element(page.getByRole('button', { name: 'Март 2026' })).toBeVisible();
	expect(document.querySelector('[role="dialog"], [popover]')).toBeNull();
});

test('SD-3: выбор того же месяца не сбивает день, а сегодняшнего ведёт на сегодня', async () => {
	const onDateChange = vi.fn();
	const open = async (name: string) => {
		await userEvent.click(page.getByRole('button', { name }));
	};

	await render(timeline({ defaultView: 'month', defaultDate: december(10), onDateChange }));
	await open('Декабрь 2026');
	await userEvent.click(page.getByText('дек', { exact: true }));
	expect(onDateChange).not.toHaveBeenCalled();
	await open('Декабрь 2026');
	await userEvent.click(page.getByText('мар', { exact: true }));
	expect(onDateChange).toHaveBeenLastCalledWith(new Date(2026, 2, 1));
	await open('Март 2026');
	await userEvent.click(page.getByText('дек', { exact: true }));
	expect(onDateChange).toHaveBeenLastCalledWith(december(23));
});

test('SD-3: день в календаре выбирается с клавиатуры, фокус возвращается на название', async () => {
	await render(timeline({ defaultView: 'day' }));
	titleButton().focus();
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => document.activeElement?.closest('[popover]')).toBeTruthy();
	await userEvent.keyboard('{ArrowRight}{Enter}');
	expect(titleText()).toBe('четверг, 24 декабря 2026 г.');
	expect(document.activeElement).toBe(titleButton());
});

test('SD-4: getTimelineRange возвращает период до первого показа', () => {
	const moment = december(23, 15, 30);

	expect(getTimelineRange(moment, 'day')).toEqual({ start: december(23), end: december(23) });
	expect(getTimelineRange(moment, 'week')).toEqual({ start: december(21), end: december(27) });
	expect(getTimelineRange(december(27, 8), 'week')).toEqual({ start: december(21), end: december(27) });
	expect(getTimelineRange(moment, 'month')).toEqual({ start: december(1), end: december(31) });
	expect(getTimelineRange(new Date(2026, 1, 14), 'month')).toEqual({
		start: new Date(2026, 1, 1),
		end: new Date(2026, 1, 28)
	});
});

test('SD-4: смена даты и вида человеком сообщает период', async () => {
	const onRangeChange = vi.fn();

	await render(timeline({ defaultDate: december(23), defaultView: 'week', onRangeChange }));
	expect(onRangeChange).not.toHaveBeenCalled();
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(onRangeChange).toHaveBeenLastCalledWith({ start: december(28), end: new Date(2027, 0, 3) });
	await userEvent.click(page.getByRole('button', { name: 'Назад' }));
	expect(onRangeChange).toHaveBeenLastCalledWith({ start: december(21), end: december(27) });
	expect(onRangeChange).toHaveBeenCalledTimes(2);
	await userEvent.click(page.getByRole('button', { name: 'Месяц' }));
	expect(onRangeChange).toHaveBeenLastCalledWith({ start: december(1), end: december(31) });
	expect(onRangeChange).toHaveBeenCalledTimes(3);
	await userEvent.click(page.getByRole('button', { name: 'Сегодня' }));
	expect(onRangeChange).toHaveBeenCalledTimes(3);
});

test('SD-4: смена даты страницей и тот же период не зовут onRangeChange', async () => {
	const onRangeChange = vi.fn();
	const screen = await render(timeline({
		date: december(23),
		view: 'week',
		onRangeChange
	}));

	expect(onRangeChange).not.toHaveBeenCalled();
	await screen.rerender(timeline({
		date: december(24),
		view: 'week',
		onRangeChange
	}));
	expect(onRangeChange).not.toHaveBeenCalled();
	await screen.rerender(timeline({
		date: december(30),
		view: 'week',
		onRangeChange
	}));
	expect(onRangeChange).not.toHaveBeenCalled();
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(onRangeChange).toHaveBeenCalledExactlyOnceWith({
		start: new Date(2027, 0, 4),
		end: new Date(2027, 0, 10)
	});
});

test('SD-5: события и линия времени считаются по поясу Asia/Yekaterinburg', async () => {
	vi.setSystemTime(new Date(Date.UTC(2026, 11, 23, 7)));
	const event = makeTrip(
		'ev-1',
		'Аэропорт',
		'bus-1',
		new Date(Date.UTC(2026, 11, 23, 3)),
		new Date(Date.UTC(2026, 11, 23, 5))
	);

	await render(timeline({
		date: december(23),
		view: 'day',
		hours: 'work',
		timeZone: 'Asia/Yekaterinburg',
		events: [event]
	}));
	const track = trackOf(rowOf('bus-1'));

	expect(eventOf('ev-1').textContent).toContain('08:00 - 10:00');
	expectSpan(eventOf('ev-1'), track, 2, 4, 15);
	expectNowAt(query('[data-timeline-now]'), track, 6, 15);
});

test('SD-5: Сегодня в поясе считается по его календарю', async () => {
	vi.setSystemTime(new Date(Date.UTC(2026, 11, 23, 20)));
	await render(timeline({
		defaultDate: undefined,
		defaultView: 'day',
		hours: 'all',
		timeZone: 'Asia/Yekaterinburg'
	}));
	expect(titleText()).toBe('четверг, 24 декабря 2026 г.');
	const track = trackOf(rowOf('bus-1'));

	expectNowAt(query('[data-timeline-now]'), track, 1, 24);
});

test('SD-5: сегодня в календаре тоже по часам пояса', async () => {
	vi.setSystemTime(new Date(Date.UTC(2026, 11, 23, 20)));
	await render(timeline({ defaultView: 'day', defaultDate: december(10), timeZone: 'Asia/Yekaterinburg' }));
	await userEvent.click(titleButton());
	await userEvent.click(page.getByRole('button', { name: /^Сегодня, / }));
	expect(titleText()).toBe('четверг, 24 декабря 2026 г.');
});

test('SD-5: перевод часов Europe/Berlin не сдвигает событие 08:00-10:00', async () => {
	const event = makeTrip(
		'ev-1',
		'Вокзал',
		'bus-1',
		new Date(Date.UTC(2026, 2, 29, 6)),
		new Date(Date.UTC(2026, 2, 29, 8))
	);

	await render(timeline({
		date: new Date(2026, 2, 29),
		view: 'day',
		hours: 'all',
		timeZone: 'Europe/Berlin',
		events: [event]
	}));
	expect(eventOf('ev-1').textContent).toContain('08:00 - 10:00');
	expectSpan(eventOf('ev-1'), trackOf(rowOf('bus-1')), 8, 10, 24);
});

test('SD-6: hours=work показывает рабочие часы, вне них событий не видно', async () => {
	const events = [
		makeTrip('inside', 'Аэропорт', 'bus-1', december(23, 8), december(23, 10)),
		makeTrip('early', 'Вокзал', 'bus-1', december(23, 5), december(23, 6)),
		makeTrip('late', 'Ремонт', 'bus-1', december(23, 22), december(23, 23)),
		makeTrip('edge', 'Экскурсия', 'bus-2', december(23, 20), december(23, 23))
	];
	const screen = await render(timeline({ view: 'day', hours: 'work', events }));

	expect(hourLabels()).toEqual(hourRange(6, 21));
	expect(eventOf('inside').textContent).toContain('Аэропорт');
	expect(document.querySelector('[data-timeline-event="early"]')).toBeNull();
	expect(document.querySelector('[data-timeline-event="late"]')).toBeNull();
	expectSpan(eventOf('edge'), trackOf(rowOf('bus-2')), 14, 15, 15);
	await screen.rerender(timeline({
		view: 'day',
		hours: 'work',
		workDayStart: 8,
		workDayEnd: 12,
		events
	}));
	expect(hourLabels()).toEqual(hourRange(8, 12));
	expect(document.querySelector('[data-timeline-event="inside"]')).not.toBeNull();
	expect(document.querySelector('[data-timeline-event="edge"]')).toBeNull();
});

test('SD-6: hours=all показывает все сутки', async () => {
	const events = [
		makeTrip('early', 'Вокзал', 'bus-1', december(23, 5), december(23, 6)),
		makeTrip('late', 'Ремонт', 'bus-1', december(23, 22), december(23, 23))
	];

	await render(timeline({ view: 'day', hours: 'all', events }));
	expect(hourLabels()).toEqual(hourRange(0, 24));
	expectSpan(eventOf('early'), trackOf(rowOf('bus-1')), 5, 6, 24);
	expectSpan(eventOf('late'), trackOf(rowOf('bus-1')), 22, 23, 24);
});

test('SD-6: hours=events берёт часы по событиям периода', async () => {
	const events = [
		makeTrip('one', 'Аэропорт', 'bus-1', december(23, 7, 40), december(23, 9, 10)),
		makeTrip('two', 'Вокзал', 'bus-2', december(23, 17, 20), december(23, 18, 45)),
		makeTrip('other', 'Ремонт', 'bus-3', december(24, 1), december(24, 2))
	];

	await render(timeline({ view: 'day', hours: 'events', events }));
	expect(hourLabels()).toEqual(hourRange(7, 19));
});

test('SD-6: в месяце hours не меняет сетку и видимость события', async () => {
	const events = [makeTrip('night', 'Ремонт', 'bus-1', december(23, 3), december(23, 4))];
	const screen = await render(timeline({ view: 'month', hours: 'work', events }));

	expect(columns()).toHaveLength(31);
	expectSpan(eventOf('night'), trackOf(rowOf('bus-1')), 22, 23, 31);
	const before = eventOf('night').getBoundingClientRect();

	await screen.rerender(timeline({ view: 'month', hours: 'all', events }));
	expect(columns()).toHaveLength(31);
	const after = eventOf('night').getBoundingClientRect();

	expect(Math.abs(after.left - before.left)).toBeLessThanOrEqual(1);
	expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(1);
});

test('SD-6: событие без строки часы не меняет', async () => {
	await render(timeline({
		view: 'day',
		hours: 'events',
		events: [
			makeTrip('trip', 'Вокзал', 'bus-1', december(23, 8), december(23, 10)),
			makeTrip('hidden', 'Вокзал', 'bus-9', december(23, 3), december(23, 5)),
			makeTrip('nowhere', 'Вокзал', null, december(23, 20), december(23, 22))
		]
	}));
	expect(hourLabels()).toEqual(hourRange(8, 10));
});

test('SD-7: hours=events без событий показывает все сутки', async () => {
	await render(timeline({ view: 'day', hours: 'events' }));
	expect(hourLabels()).toEqual(hourRange(0, 24));
});

test('SD-7: hours=events с событием через полночь показывает все сутки', async () => {
	const crossing = makeTrip('night', 'Вокзал', 'bus-1', december(23, 22), december(24, 6));
	const props = { hours: 'events', events: [crossing] } as const;
	const screen = await render(timeline({ ...props, view: 'week' }));

	expect(hourLabels().slice(0, 24)).toEqual(hourRange(0, 24));
	// полночь это край дня, а не середина: виден только вечер
	await screen.rerender(timeline({ ...props, view: 'day' }));
	expect(hourLabels()).toEqual(hourRange(22, 24));
});

test('SD-8: без начала или конца событие тянется до края периода', async () => {
	const rows: readonly Bus[] = Array.from({ length: 6 }, (_, index) => ({
		id: `bus-${String(index + 1)}`,
		title: `Автобус ${String(101 + index)}`,
		driver: 'Водитель',
		group: 'main'
	}));
	const events: readonly Trip[] = [
		makeTrip('null-start', 'Аэропорт', 'bus-1', null, december(23, 4)),
		makeTrip('bad-start', 'Вокзал', 'bus-2', new Date(''), december(23, 5)),
		makeTrip('old-start', 'Ремонт', 'bus-3', new Date(1899, 11, 23), december(23, 6)),
		makeTrip('future-start', 'Экскурсия', 'bus-4', new Date(2100, 0, 1), december(23, 7)),
		makeTrip('null-end', 'Аэропорт', 'bus-5', december(23, 20), null),
		makeTrip('future-end', 'Вокзал', 'bus-6', december(23, 21), new Date(2100, 0, 1))
	];

	await render(timeline({ rows, view: 'day', hours: 'all', events, height: 400 }));
	expectSpan(eventOf('null-start'), trackOf(rowOf('bus-1')), 0, 4, 24);
	expectSpan(eventOf('bad-start'), trackOf(rowOf('bus-2')), 0, 5, 24);
	expectSpan(eventOf('old-start'), trackOf(rowOf('bus-3')), 0, 6, 24);
	expectSpan(eventOf('future-start'), trackOf(rowOf('bus-4')), 0, 7, 24);
	expectSpan(eventOf('null-end'), trackOf(rowOf('bus-5')), 20, 24, 24);
	expectSpan(eventOf('future-end'), trackOf(rowOf('bus-6')), 21, 24, 24);
	expect(eventOf('null-start').textContent).toContain('…');
	expect(eventOf('null-end').textContent).toContain('…');
	expect(eventOf('future-end').textContent).toContain('…');
});

test('SD-8: конец не позже начала занимает одну ячейку', async () => {
	const events = [
		makeTrip('backwards', 'Аэропорт', 'bus-1', december(23, 8), december(23, 7)),
		makeTrip('same', 'Вокзал', 'bus-2', december(23, 8, 10), december(23, 8, 10))
	];
	const screen = await render(timeline({ view: 'day', hours: 'work', events }));

	expectSpan(eventOf('backwards'), trackOf(rowOf('bus-1')), 2, 2.5, 15);
	expectSpan(eventOf('same'), trackOf(rowOf('bus-2')), 2, 2.5, 15);
	await screen.rerender(timeline({ view: 'month', events }));
	expectSpan(eventOf('backwards'), trackOf(rowOf('bus-1')), 22, 23, 31);
});

test('SD-8: у края, который ушёл за период, нет скругления', async () => {
	await render(timeline({
		view: 'day',
		events: [
			makeTrip('left', 'Вокзал', 'bus-1', december(22, 20), december(23, 10)),
			makeTrip('right', 'Вокзал', 'bus-2', december(23, 20), december(24, 10)),
			makeTrip('whole', 'Вокзал', 'bus-3', december(23), december(24))
		]
	}));
	const corners = (key: string) => {
		const { borderTopLeftRadius: left, borderTopRightRadius: right } = getComputedStyle(eventOf(key));

		return [left === '0px', right === '0px'];
	};

	expect(corners('left')).toEqual([true, false]);
	expect(corners('right')).toEqual([false, true]);
	expect(corners('whole')).toEqual([false, false]);
});

test('SD-9: фон из getEventColor, текст чёрный или белый по читаемости', async () => {
	const events: readonly Trip[] = [
		{ ...makeTrip('white', 'Аэропорт', 'bus-1', december(23, 8), december(23, 10)), color: '#ffffff' },
		{ ...makeTrip('black', 'Вокзал', 'bus-2', december(23, 8), december(23, 10)), color: '#000000' },
		{ ...makeTrip('light', 'Ремонт', 'bus-3', december(23, 8), december(23, 10)), color: '#cfe8ff' },
		{ ...makeTrip('dark', 'Экскурсия', 'bus-1', december(23, 12), december(23, 14)), color: '#0b3d91' },
		{ ...makeTrip('faint', 'Экскурсия', 'bus-2', december(23, 12), december(23, 14)), color: 'rgb(0 0 0 / 0.2)' },
		{ ...makeTrip('dense', 'Экскурсия', 'bus-3', december(23, 12), december(23, 14)), color: 'rgb(0 0 0 / 0.8)' }
	];

	await render(timeline({
		view: 'day',
		events,
		getEventColor: (item) => item.color
	}));
	const style = (key: string) => getComputedStyle(eventOf(key));

	expect(style('white').backgroundColor).toBe('rgb(255, 255, 255)');
	expect(style('white').color).toBe('oklch(0 0 0)');
	expect(style('black').backgroundColor).toBe('rgb(0, 0, 0)');
	expect(style('black').color).toBe('oklch(1 0 0)');
	expect(style('light').backgroundColor).toBe('rgb(207, 232, 255)');
	expect(style('light').color).toBe('oklch(0 0 0)');
	expect(style('dark').backgroundColor).toBe('rgb(11, 61, 145)');
	expect(style('dark').color).toBe('oklch(1 0 0)');
	// фон просвечивает, а текст нет
	expect(style('faint').color).toBe('oklch(0 0 0)');
	expect(style('dense').color).toBe('oklch(1 0 0)');
});

test('SD-10: без renderEvent показывает название и время, разные дни с датами', async () => {
	const events = [
		makeTrip('same', 'Аэропорт', 'bus-1', december(23, 8), december(23, 10, 30)),
		makeTrip('cross', 'Вокзал', 'bus-1', december(23, 22), december(24, 6))
	];

	await render(timeline({ view: 'week', date: december(23), hours: 'all', events }));
	expect(eventOf('same').textContent).toContain('Аэропорт');
	expect(eventOf('same').textContent).toContain('08:00 - 10:30');
	expect(eventOf('cross').textContent).toContain('Вокзал');
	expect(eventOf('cross').textContent).toContain('23.12.2026 22:00 - 24.12.2026 06:00');
});

test('SD-10: у события без края вместо времени многоточие', async () => {
	const events = [
		makeTrip('no-start', 'Аэропорт', 'bus-1', null, december(23, 22)),
		makeTrip('no-end', 'Вокзал', 'bus-2', december(23, 22), null)
	];

	await render(timeline({ view: 'day', hours: 'all', events }));
	expect(eventOf('no-start').textContent).toContain('… - 23.12.2026 22:00');
	expect(eventOf('no-end').textContent).toContain('23.12.2026 22:00 - …');
});

test('SD-10: renderEvent получает событие, вид и время строкой', async () => {
	const event = makeTrip('cross', 'Вокзал', 'bus-1', december(23, 22), december(24, 6));
	const renderEvent = vi.fn((item: Trip, state: { view: string; time: string }) => (
		<span>Своё: {item.title} ({state.time})</span>
	));

	await render(timeline({
		view: 'week',
		date: december(23),
		hours: 'all',
		events: [event],
		renderEvent
	}));
	expect(renderEvent).toHaveBeenCalledExactlyOnceWith(
		event,
		{ view: 'week', time: '23.12.2026 22:00 - 24.12.2026 06:00' }
	);
	expect(eventOf('cross').textContent).toContain('Своё: Вокзал');
});

test('SD-11: клик и двойной клик по событию отдают событие и событие браузера', async () => {
	const event = makeTrip('ev-1', 'Аэропорт', 'bus-1', december(23, 8), december(23, 10));
	let clickEvent: Trip | undefined;
	let doubleEvent: Trip | undefined;
	let clickNative: ReactMouseEvent<HTMLElement> | undefined;
	let doubleNative: ReactMouseEvent<HTMLElement> | undefined;
	const onEventClick = vi.fn((item: Trip, nativeEvent: ReactMouseEvent<HTMLElement>) => {
		clickEvent = item;
		clickNative = nativeEvent;
	});
	const onEventDoubleClick = vi.fn((item: Trip, nativeEvent: ReactMouseEvent<HTMLElement>) => {
		doubleEvent = item;
		doubleNative = nativeEvent;
	});

	await render(timeline({
		view: 'day',
		hours: 'all',
		events: [event],
		onEventClick,
		onEventDoubleClick
	}));
	const element = eventOf('ev-1');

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

test('SD-11: с onEventClick событие доступно по Tab и Enter нажимает его', async () => {
	const event = makeTrip('ev-1', 'Аэропорт', 'bus-1', december(23, 8), december(23, 10));
	let clicked: Trip | undefined;
	const onEventClick = vi.fn((item: Trip) => {
		clicked = item;
	});

	await render(timeline({
		view: 'day',
		hours: 'all',
		events: [event],
		onEventClick
	}));
	const element = eventOf('ev-1');

	for (let index = 0; index < 30 && document.activeElement !== element; index++) {
		await userEvent.tab();
	}

	expect(document.activeElement).toBe(element);
	await userEvent.keyboard('{Enter}');
	expect(onEventClick).toHaveBeenCalledOnce();
	expect(clicked).toBe(event);
});

test('SD-11: Tab идёт по событиям строки по времени, событие нажимает только Enter', async () => {
	const onEventClick = vi.fn();

	await render(timeline({
		view: 'day',
		events: [
			makeTrip('late', 'Вокзал', 'bus-1', december(23, 14), december(23, 15)),
			makeTrip('early', 'Аэропорт', 'bus-1', december(23, 8), december(23, 9))
		],
		renderEvent: ({ id }) => (
			<a
				href='#'
				onClick={(event) => {
					event.preventDefault();
				}}
			>{id}</a>
		),
		onEventClick
	}));
	eventOf('early').focus();
	await userEvent.keyboard('a{Escape}');
	expect(onEventClick).not.toHaveBeenCalled();
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement?.textContent).toBe('early');
	await userEvent.keyboard('{Enter}');
	expect(onEventClick).not.toHaveBeenCalled();
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(eventOf('late'));
	await userEvent.keyboard('{Enter}');
	expect(onEventClick).toHaveBeenCalledOnce();
});

test('SD-12: поля кита внутри события нажимаются сами', async () => {
	const onEventClick = vi.fn();

	await render(timeline({
		view: 'day',
		eventHeight: 100,
		events: [makeTrip('trip', 'Вокзал', 'bus-1', december(23, 8), december(23, 12))],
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
			</>
		),
		onEventClick
	}));
	await userEvent.click(page.getByRole('combobox', { name: 'Статус' }));
	await userEvent.keyboard('{Escape}');
	await userEvent.click(page.getByText('флажок'));
	await userEvent.click(page.getByText('своё'));
	await userEvent.click(page.getByText('окно'));
	expect(onEventClick).not.toHaveBeenCalled();
});

test('SD-12: нажатие в окне, открытом из события, остаётся в окне', async () => {
	const onEventClick = vi.fn();
	const onSlotClick = vi.fn();

	await render(timeline({
		view: 'day',
		events: [makeTrip('trip', 'Вокзал', 'bus-1', december(23, 8), december(23, 9))],
		renderEvent: () => createPortal(<div data-testid='outside'>Окно</div>, document.body),
		onEventClick,
		onSlotClick
	}));
	await userEvent.click(page.getByTestId('outside'));
	expect(onEventClick).not.toHaveBeenCalled();
	expect(onSlotClick).not.toHaveBeenCalled();
});

test('SD-12: ссылка, кнопка и поле внутри события не зовут обработчики события', async () => {
	const event = makeTrip('ev-1', 'Аэропорт', 'bus-1', december(23, 8), december(23, 20));
	const onEventClick = vi.fn();
	const onEventDoubleClick = vi.fn();
	const onLinkClick = vi.fn();
	const onButtonClick = vi.fn();

	await render(timeline({
		view: 'day',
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
				<button type='button' onClick={onButtonClick}>Позвонить</button>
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
	await userEvent.click(input);
	expect(document.activeElement).toBe(input.element());
	expect(onEventClick).not.toHaveBeenCalled();
	await userEvent.dblClick(button);
	expect(onEventDoubleClick).not.toHaveBeenCalled();
	await click(eventOf('ev-1'), { x: 600, y: 10 });
	expect(onEventClick).toHaveBeenCalledOnce();
});

test('SD-13: клик и двойной клик по пустому месту отдают ячейку полчаса', async () => {
	const event = makeTrip('ev-1', 'Аэропорт', 'bus-1', december(23, 10), december(23, 11));
	let clickNative: ReactMouseEvent<HTMLElement> | undefined;
	const onSlotClick = vi.fn((_slot: TimelineSlot<Bus>, nativeEvent: ReactMouseEvent<HTMLElement>) => {
		clickNative = nativeEvent;
	});
	const onSlotDoubleClick = vi.fn();

	await render(timeline({
		view: 'day',
		hours: 'work',
		events: [event],
		onSlotClick,
		onSlotDoubleClick
	}));
	const track = trackOf(rowOf('bus-1'));
	const trackRect = track.getBoundingClientRect();
	const x = trackRect.width * (2 + 15 / 60) / 15;

	await click(track, { x, y: 10 });
	expect(onSlotClick).toHaveBeenCalledExactlyOnceWith(
		{ row: pick(defaultRows, 0), start: december(23, 8), end: december(23, 8, 30) },
		expect.any(Object)
	);
	expect(clickNative?.type).toBe('click');
	const doubleX = trackRect.width * (2 + 40 / 60) / 15;

	await doubleClick(track, { x: doubleX, y: 10 });
	expect(onSlotDoubleClick).toHaveBeenCalledExactlyOnceWith(
		{ row: pick(defaultRows, 0), start: december(23, 8, 30), end: december(23, 9) },
		expect.any(Object)
	);
});

test('SD-13: нажатие на событие не считается пустым местом, время ячейки в поясе', async () => {
	const onSlotClick = vi.fn();
	const start = new Date(Date.UTC(2026, 11, 23, 5));

	await render(timeline({
		view: 'day',
		hours: 'work',
		timeZone: 'Asia/Yekaterinburg',
		events: [makeTrip('trip', 'Вокзал', 'bus-1', start, new Date(Date.UTC(2026, 11, 23, 7)))],
		onSlotClick
	}));
	await userEvent.click(eventOf('trip'));
	expect(onSlotClick).not.toHaveBeenCalled();
	const track = trackOf(rowOf('bus-2'));

	await click(track, { x: track.getBoundingClientRect().width * 4.25 / 15, y: 10 });
	expect(onSlotClick).toHaveBeenCalledExactlyOnceWith(
		{ row: pick(defaultRows, 1), start, end: new Date(Date.UTC(2026, 11, 23, 5, 30)) },
		expect.any(Object)
	);
});

test('SD-13: в день перевода часов конец ячейки не раньше начала', async () => {
	const onSlotClick = vi.fn();
	const clickAt = async (hours: number) => {
		const track = trackOf(rowOf('bus-1'));

		scroller().scrollLeft = 0;
		await frames();
		await click(track, { x: track.getBoundingClientRect().width * hours / 24, y: 10 });
	};
	const props = { view: 'day', timeZone: 'Europe/Berlin', onSlotClick } as const;
	const screen = await render(timeline({ ...props, date: new Date(2026, 2, 29) }));

	// 02:30 в этот день нет, после 01:59 сразу 03:00
	await clickAt(2.75);
	expect(onSlotClick.mock.lastCall?.[0]).toMatchObject({
		start: new Date(Date.UTC(2026, 2, 29, 1, 30)),
		end: new Date(Date.UTC(2026, 2, 29, 2))
	});

	// 02:30 в этот день бывает дважды
	await screen.rerender(timeline({ ...props, date: new Date(2026, 9, 25) }));
	await clickAt(2.75);
	expect(onSlotClick.mock.lastCall?.[0]).toMatchObject({
		start: new Date(Date.UTC(2026, 9, 25, 0, 30)),
		end: new Date(Date.UTC(2026, 9, 25, 1))
	});
});

test('SD-13: в месяце нажатие по пустому месту отдаёт день', async () => {
	const onSlotClick = vi.fn();

	await render(timeline({ view: 'month', onSlotClick }));
	const area = scroller();

	area.scrollLeft = 0;
	await frames();
	const track = trackOf(rowOf('bus-1'));

	await click(track, { x: track.getBoundingClientRect().width / 31 / 2, y: 10 });
	expect(onSlotClick).toHaveBeenCalledExactlyOnceWith(
		{ row: pick(defaultRows, 0), start: december(1), end: december(2) },
		expect.any(Object)
	);
});

test('SD-14: toolbarStart в начале шапки, toolbarEnd перед кнопками видов', async () => {
	await render(timeline({
		view: 'day',
		toolbarStart: <span data-testid='toolbar-start'>Календарь</span>,
		toolbarEnd: <span data-testid='toolbar-end'>Сводка</span>
	}));
	const start = page.getByTestId('toolbar-start').element();
	const end = page.getByTestId('toolbar-end').element();
	const today = page.getByRole('button', { name: 'Сегодня' }).element();
	const day = page.getByRole('button', { name: 'День' }).element();

	await expect.element(page.getByTestId('toolbar-start')).toBeVisible();
	await expect.element(page.getByTestId('toolbar-end')).toBeVisible();
	expect(start.compareDocumentPosition(today) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	expect(today.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	expect(end.compareDocumentPosition(day) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('SD-15: загрузка показывает спиннер поверх событий, шапка доступна', async () => {
	const event = makeTrip('ev-1', 'Аэропорт', 'bus-1', december(23, 8), december(23, 10));
	const onEventClick = vi.fn();
	const onSlotClick = vi.fn();
	const onDateChange = vi.fn();
	const props: Partial<TimelineProps<Trip, Bus>> = {
		date: december(23),
		view: 'day',
		hours: 'all',
		events: [event],
		onEventClick,
		onSlotClick,
		onDateChange
	};
	const screen = await render(timeline({ ...props, loading: true }));

	expect(eventElements()).toHaveLength(1);
	await expect.element(page.getByRole('status')).toBeVisible();
	const element = eventOf('ev-1');
	const rect = element.getBoundingClientRect();
	const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);

	expect(top?.closest('[data-timeline-event]')).toBeNull();
	await userEvent.click(trackOf(rowOf('bus-1')), { position: { x: 20, y: 10 }, force: true });
	expect(onEventClick).not.toHaveBeenCalled();
	expect(onSlotClick).not.toHaveBeenCalled();
	expect(titleText()).toBe('среда, 23 декабря 2026 г.');
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(onDateChange).toHaveBeenCalledExactlyOnceWith(december(24));
	await screen.rerender(timeline({ ...props, loading: false }));
	await click(eventOf('ev-1'), { x: 10, y: 10 });
	expect(onEventClick).toHaveBeenCalledOnce();
});

test('SD-15: при загрузке до событий не дойти и клавишей Tab', async () => {
	await render(timeline({
		view: 'day',
		loading: true,
		events: [makeTrip('trip', 'Вокзал', 'bus-1', december(23, 8), december(23, 9))],
		onEventClick: vi.fn()
	}));
	eventOf('trip').focus();
	expect(document.activeElement).toBe(document.body);
});

test('SD-16: линия времени в дне и неделе, если время попало в видимые часы', async () => {
	const screen = await render(timeline({ view: 'day', hours: 'work' }));

	expectNowAt(query('[data-timeline-now]'), trackOf(rowOf('bus-1')), 6, 15);
	await screen.rerender(timeline({ view: 'day', hours: 'work', workDayStart: 14, workDayEnd: 21 }));
	expect(document.querySelector('[data-timeline-now]')).toBeNull();
	await screen.rerender(timeline({ view: 'week', hours: 'work' }));
	expectNowAt(
		query('[data-timeline-now]'),
		trackOf(rowOf('bus-1')),
		2 * 15 + 6,
		7 * 15
	);
	await screen.rerender(timeline({ view: 'week', date: december(10), hours: 'work' }));
	expect(document.querySelector('[data-timeline-now]')).toBeNull();
	await screen.rerender(timeline({ view: 'month' }));
	expect(document.querySelector('[data-timeline-now]')).toBeNull();
});

test('SD-16: линия времени сдвигается сама раз в минуту', async () => {
	vi.useFakeTimers({
		toFake: ['Date', 'setInterval', 'clearInterval'],
		now: new Date(2026, 11, 23, 12)
	});
	await render(timeline({ view: 'day', hours: 'work' }));
	const track = trackOf(rowOf('bus-1'));
	const before = query('[data-timeline-now]').getBoundingClientRect();

	expectNowAt(query('[data-timeline-now]'), track, 6, 15);
	vi.advanceTimersByTime(59_000);
	await frames();
	expect(query('[data-timeline-now]').getBoundingClientRect().left).toBe(before.left);
	vi.advanceTimersByTime(1000);
	await frames();
	expect(query('[data-timeline-now]').getBoundingClientRect().left).toBeGreaterThan(before.left);
	vi.advanceTimersByTime(59 * 60_000);
	await frames();
	expectNowAt(query('[data-timeline-now]'), track, 7, 15);
});

test('TM-1: строки идут в порядке rows, ссылка в заголовке нажимается, текст выделяется', async () => {
	const rows: readonly Bus[] = [pick(defaultRows, 1), pick(defaultRows, 0), pick(defaultRows, 2)];
	const onLinkClick = vi.fn();

	await render(timeline({
		rows,
		renderRow: (row) => (
			<span style={{ display: 'flex', flexDirection: 'column' }}>
				<a
					href='#'
					onClick={(mouseEvent) => {
						mouseEvent.preventDefault();
						onLinkClick(row);
					}}
				>{row.title}</a>
				<span>{row.driver}</span>
			</span>
		)
	}));
	expect(rowElements().map((element) => element.getAttribute('data-timeline-row'))).toEqual([
		'bus-2',
		'bus-1',
		'bus-3'
	]);
	const link = page.getByRole('link', { name: 'Автобус 102' });

	await userEvent.click(link);
	expect(onLinkClick).toHaveBeenCalledExactlyOnceWith(pick(defaultRows, 1));
	await userEvent.dblClick(page.getByText('Борис'), { position: { x: 5, y: 5 } });
	expect(window.getSelection()?.toString().trim() ?? '').toContain('Борис');
});

test('TM-2: событие лежит в строке из getEventRow, null и неизвестный ключ скрыты', async () => {
	const events = [
		makeTrip('ev-1', 'Аэропорт', 'bus-2', december(23, 8), december(23, 9)),
		makeTrip('ev-null', 'Вокзал', null, december(23, 8), december(23, 9)),
		makeTrip('ev-missing', 'Ремонт', 'bus-9', december(23, 8), december(23, 9)),
		makeTrip('ev-2', 'Экскурсия', 'bus-1', december(23, 10), december(23, 11))
	];

	await render(timeline({ view: 'day', events }));
	expect(eventElements().map((element) => element.getAttribute('data-timeline-event')).sort()).toEqual([
		'ev-1',
		'ev-2'
	]);
	expect(eventOf('ev-1').closest('[data-timeline-row]')?.getAttribute('data-timeline-row')).toBe('bus-2');
	expect(eventOf('ev-2').closest('[data-timeline-row]')?.getAttribute('data-timeline-row')).toBe('bus-1');
	expect(document.querySelector('[data-timeline-event="ev-null"]')).toBeNull();
	expect(document.querySelector('[data-timeline-event="ev-missing"]')).toBeNull();
	expect(rowOf('bus-3')).toBeTruthy();
});

test('TM-3: в дне и неделе столбец это час, в месяце день', async () => {
	const screen = await render(timeline({ view: 'day', hours: 'all' }));

	expect(columns()).toHaveLength(24);
	expect(hourLabels()).toEqual(hourRange(0, 24));
	await screen.rerender(timeline({ view: 'week', hours: 'all', date: december(23) }));
	expect(columns()).toHaveLength(7 * 24);
	const weekDates = dateTexts();

	expect(weekDates).toHaveLength(7);
	expect(pick(weekDates, 0)).toContain('пн');
	expect(pick(weekDates, 0)).toContain('21');
	expect(pick(weekDates, 6)).toContain('вс');
	expect(pick(weekDates, 6)).toContain('27');
	await screen.rerender(timeline({ view: 'month', date: december(23) }));
	expect(columns()).toHaveLength(31);
	const day21 = columnAt(20);

	expect(day21.textContent).toContain('пн');
	expect(day21.textContent).toContain('21');
});

test('TM-4: событие занимает целые ячейки, полночь и 23:59:59 не занимают следующий день', async () => {
	const snapping = makeTrip('snap', 'Аэропорт', 'bus-1', december(23, 8, 10), december(23, 8, 40));
	const screen = await render(timeline({ view: 'day', hours: 'work', events: [snapping] }));

	expectSpan(eventOf('snap'), trackOf(rowOf('bus-1')), 2, 3, 15);
	const monthEvents = [
		makeTrip('midnight', 'Вокзал', 'bus-1', december(23, 22), december(24)),
		makeTrip('almost', 'Ремонт', 'bus-2', december(23, 22), new Date(2026, 11, 23, 23, 59, 59)),
		makeTrip('past', 'Экскурсия', 'bus-3', december(23, 22), december(24, 0, 1))
	];

	await screen.rerender(timeline({ view: 'month', events: monthEvents }));
	expectSpan(eventOf('midnight'), trackOf(rowOf('bus-1')), 22, 23, 31);
	expectSpan(eventOf('almost'), trackOf(rowOf('bus-2')), 22, 23, 31);
	expectSpan(eventOf('past'), trackOf(rowOf('bus-3')), 22, 24, 31);
});

test('TM-5: пересекающиеся события встают друг под другом и поднимают строку', async () => {
	const events = [
		makeTrip('a', 'Аэропорт', 'bus-1', december(23, 8), december(23, 9)),
		makeTrip('b', 'Вокзал', 'bus-1', december(23, 9), december(23, 10)),
		makeTrip('c', 'Ремонт', 'bus-1', december(23, 8, 30), december(23, 9, 30)),
		makeTrip('single', 'Экскурсия', 'bus-2', december(23, 12), december(23, 13))
	];

	await render(timeline({ view: 'day', hours: 'all', events }));
	const firstRow = rowOf('bus-1');
	const singleRow = rowOf('bus-2');
	const a = eventOf('a').getBoundingClientRect();
	const b = eventOf('b').getBoundingClientRect();
	const c = eventOf('c').getBoundingClientRect();

	expect(Math.abs(a.top - b.top)).toBeLessThanOrEqual(1);
	expect(c.top).toBeGreaterThanOrEqual(a.bottom - 1);
	expect(firstRow.getBoundingClientRect().height).toBeGreaterThan(singleRow.getBoundingClientRect().height);
	expectSpan(eventOf('a'), trackOf(firstRow), 8, 9, 24);
	expectSpan(eventOf('c'), trackOf(firstRow), 8.5, 9.5, 24);
});

test('TM-6: eventHeight и columnWidth меняются сразу, узкие столбцы растягиваются', async () => {
	const event = makeTrip('ev-1', 'Аэропорт', 'bus-1', december(23, 8), december(23, 10));
	const screen = await render(timeline({ view: 'day', hours: 'work', events: [event] }));
	const eventHeight = () => eventOf('ev-1').getBoundingClientRect().height;

	expect(Math.abs(eventHeight() - 40)).toBeLessThanOrEqual(1);
	expect(Math.abs(columnAt(0).getBoundingClientRect().width - 60)).toBeLessThanOrEqual(1);
	await screen.rerender(timeline({
		view: 'day',
		hours: 'work',
		events: [event],
		eventHeight: 70
	}));
	expect(Math.abs(eventHeight() - 70)).toBeLessThanOrEqual(1);
	await screen.rerender(timeline({
		view: 'day',
		hours: 'work',
		events: [event],
		eventHeight: 70,
		columnWidth: 90
	}));
	expect(Math.abs(eventHeight() - 70)).toBeLessThanOrEqual(1);
	expect(Math.abs(columnAt(0).getBoundingClientRect().width - 90)).toBeLessThanOrEqual(1);
	await screen.rerender(timeline({
		view: 'month',
		events: [event],
		eventHeight: 70,
		columnWidth: 10
	}));
	const track = trackOf(rowOf('bus-1'));
	const stretched = columnAt(0).getBoundingClientRect().width;

	expect(stretched).toBeGreaterThan(10);
	expect(Math.abs(stretched - track.getBoundingClientRect().width / 31)).toBeLessThanOrEqual(1);
});

test('TM-6: после смены columnWidth у левого края остаётся то же время', async () => {
	const screen = await render(timeline({ view: 'day', hours: 'all', columnWidth: 60 }));
	const findColumn = () => {
		const found = columns().find((element) => {
			const label = element.querySelector<HTMLElement>('[data-timeline-label]');

			return label ? textOf(label).trim() === '06:00' : false;
		});

		if (!found) {
			throw new Error('Столбец 06:00 не найден');
		}

		return found;
	};
	const leftBefore = findColumn().getBoundingClientRect().left;

	await screen.rerender(timeline({ view: 'day', hours: 'all', columnWidth: 120 }));
	expect(Math.abs(findColumn().getBoundingClientRect().width - 120)).toBeLessThanOrEqual(1);
	expect(Math.abs(findColumn().getBoundingClientRect().left - leftBefore)).toBeLessThanOrEqual(1);
});

test('TM-7: в узких столбцах подписи часов идут реже и не налезают друг на друга', async () => {
	const screen = await render(timeline({ view: 'day', hours: 'all', columnWidth: 60 }));

	expect(hourLabels()).toEqual(hourRange(0, 24));
	for (const width of [30, 15]) {
		await screen.rerender(timeline({ view: 'day', hours: 'all', columnWidth: width }));
		const visible = columns()
			.map((column) => column.querySelector<HTMLElement>('[data-timeline-label]'))
			.filter((label): label is HTMLElement => {
				if (!label) {
					return false;
				}

				const style = getComputedStyle(label);
				const rect = label.getBoundingClientRect();

				return textOf(label).trim() !== ''
					&& style.visibility !== 'hidden'
					&& style.display !== 'none'
					&& style.opacity !== '0'
					&& rect.width > 0
					&& rect.height > 0;
			});
		const rects = visible.map((label) => label.getBoundingClientRect());

		expect(rects.length).toBeGreaterThan(0);
		expect(rects.length).toBeLessThan(24);
		for (let index = 1; index < rects.length; index++) {
			expect(pick(rects, index).left).toBeGreaterThanOrEqual(pick(rects, index - 1).right - 1);
		}

		const hours = visible.map((label) => Number(textOf(label).slice(0, 2)));

		for (let index = 1; index < hours.length; index++) {
			expect(pick(hours, index) - pick(hours, index - 1)).toBeGreaterThanOrEqual(2);
		}
	}
});

test('TM-7: подпись в конце дня не ложится на следующий день', async () => {
	const screen = await render(timeline({ view: 'week', hours: 'work', columnWidth: 20 }));
	const visible = () => columns().slice(0, 15).flatMap((column) => {
		const label = query('[data-timeline-label]', column);

		return label.checkVisibility() ? [Number(textOf(label).slice(0, 2))] : [];
	});

	expect(visible()).toEqual([6, 8, 10, 12, 14, 16, 18]);
	await screen.rerender(timeline({ view: 'week', hours: 'work', columnWidth: 12 }));
	expect(visible()).toEqual([6, 10, 14]);
});

test.each(['classic', 'probe'] as const)('TM-7: подписи не налезают и с другим шрифтом, тема %s', async (theme) => {
	applyTheme(theme);
	const screen = await render(timeline({ view: 'week' }));

	for (const columnWidth of [60, 50, 40, 30, 20, 15]) {
		await screen.rerender(timeline({ view: 'week', columnWidth }));
		const rects = [...document.querySelectorAll<HTMLElement>('[data-timeline-label]')]
			.filter((label) => label.checkVisibility())
			.map((label) => label.getBoundingClientRect());
		const overlaps = rects.filter((rect, index) => index > 0 && rect.left < pick(rects, index - 1).right - 1);

		expect(overlaps, `ширина ${String(columnWidth)}`).toEqual([]);
	}
});

test('TM-8: в разметке только видимые строки, после прокрутки видна последняя', async () => {
	const manyRows: readonly Bus[] = Array.from({ length: 1000 }, (_, index) => ({
		id: `row-${String(index + 1)}`,
		title: `Автобус ${String(index + 101)}`,
		driver: 'Водитель',
		group: 'main'
	}));

	await render(timeline({ rows: manyRows, height: 400 }));
	expect(rowElements().length).toBeLessThan(60);
	const area = scroller();

	area.scrollTop = area.scrollHeight;
	await frames(5);
	expect(rowElements().length).toBeLessThan(60);
	const last = rowOf('row-1000');
	const lastRect = last.getBoundingClientRect();
	const areaRect = area.getBoundingClientRect();

	expect(lastRect.bottom).toBeLessThanOrEqual(areaRect.bottom + 1);
	expect(lastRect.top).toBeGreaterThanOrEqual(areaRect.top - 1);
});

test('TM-8: лента без высоты от страницы не рисует все строки', async () => {
	const rows = Array.from({ length: 1000 }, (_, index) => ({ ...pick(defaultRows, 0), id: String(index) }));

	await render(<div style={{ display: 'block' }}>{timeline({ rows })}</div>);
	const parent = query('[data-testid="page"]');

	parent.style.height = 'auto';
	parent.style.display = 'block';
	await frames(5);
	expect(rowElements().length).toBeLessThan(60);
});

test('TM-6: новая высота событий действует и на строки, которых нет в разметке', async () => {
	const rows = Array.from({ length: 1000 }, (_, index) => ({ ...pick(defaultRows, 0), id: String(index) }));
	const screen = await render(timeline({ rows }));
	const head = scroller().scrollHeight - 1000 * 45;

	// эти строки уже измерены
	scroller().scrollTop = 1000;
	await frames(5);
	scroller().scrollTop = 0;
	await frames(5);
	await screen.rerender(timeline({ rows, eventHeight: 80 }));
	await expect.poll(() => scroller().scrollHeight).toBe(head + 1000 * 85);
});

test('TM-9: между соседними строками с разными группами жирная черта', async () => {
	const rows: readonly Bus[] = [
		{ id: 'g-1', title: 'Автобус 101', driver: 'Анна', group: 'a' },
		{ id: 'g-2', title: 'Автобус 102', driver: 'Борис', group: 'a' },
		{ id: 'g-3', title: 'Автобус 103', driver: 'Вера', group: 'b' },
		{ id: 'g-4', title: 'Автобус 104', driver: 'Глеб', group: 'b' },
		{ id: 'g-5', title: 'Автобус 105', driver: 'Дарья', group: 'c' }
	];

	await render(timeline({ rows, getRowGroup: (row) => row.group }));
	expect(rowElements().map((element) => element.hasAttribute('data-group-start'))).toEqual([
		false,
		false,
		true,
		false,
		true
	]);
});

test('TM-10: подвал показывает число строк, footer заменяет его, footer null убирает', async () => {
	const rows: readonly Bus[] = Array.from({ length: 7 }, (_, index) => ({
		id: `row-${String(index + 1)}`,
		title: `Автобус ${String(101 + index)}`,
		driver: 'Водитель',
		group: 'main'
	}));
	const screen = await render(timeline({ rows }));

	expect(ownText(footer())).toContain('7');
	await screen.rerender(timeline({ rows, footer: <span>Свой подвал</span> }));
	expect(ownText(footer()).trim()).toBe('Свой подвал');
	await screen.rerender(timeline({ rows, footer: null }));
	expect(footer()).toBeNull();
});

test('TM-11: без строк emptyText или текст по умолчанию, при загрузке текста нет', async () => {
	const screen = await render(timeline({ rows: [] }));

	expect(ownText(emptyState()).trim()).toBe('Нет записей для отображения');
	await screen.rerender(timeline({ rows: [], emptyText: <span>Рейсов нет</span> }));
	expect(ownText(emptyState()).trim()).toBe('Рейсов нет');
	await screen.rerender(timeline({ rows: [], emptyText: <span>Рейсов нет</span>, loading: true }));
	expect(emptyState()).toBeNull();
	await expect.element(page.getByRole('status')).toBeVisible();
});

test('TM-12: лента прокручена к сегодняшнему дню, иначе к первому', async () => {
	await render(timeline({
		defaultDate: december(10),
		defaultView: 'week',
		hours: 'work',
		columnWidth: 60
	}));
	const area = scroller();

	expect(Math.abs(area.scrollLeft)).toBeLessThanOrEqual(1);
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(Math.abs(area.scrollLeft)).toBeLessThanOrEqual(1);
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	expect(Math.abs(area.scrollLeft - 2 * 15 * 60)).toBeLessThanOrEqual(1);
	await userEvent.click(page.getByRole('button', { name: 'Месяц' }));
	const maxMonthScroll = area.scrollWidth - area.clientWidth;

	expect(Math.abs(area.scrollLeft - Math.min(22 * 60, maxMonthScroll))).toBeLessThanOrEqual(1);
	await userEvent.click(page.getByRole('button', { name: 'День' }));
	expect(Math.abs(area.scrollLeft)).toBeLessThanOrEqual(1);
});

test('TM-12: при видимых всех сутках прокрутка к началу рабочих часов', async () => {
	const screen = await render(timeline({
		date: december(23),
		view: 'day',
		hours: 'all',
		columnWidth: 60
	}));

	expect(Math.abs(scroller().scrollLeft - 6 * 60)).toBeLessThanOrEqual(1);
	await screen.rerender(timeline({
		date: december(23),
		view: 'week',
		hours: 'all',
		columnWidth: 60
	}));
	expect(Math.abs(scroller().scrollLeft - (2 * 24 + 6) * 60)).toBeLessThanOrEqual(1);
});

test('TM-12: прокрутка по строкам остаётся на месте при смене даты', async () => {
	const manyRows: readonly Bus[] = Array.from({ length: 40 }, (_, index) => ({
		id: `row-${String(index + 1)}`,
		title: `Автобус ${String(index + 101)}`,
		driver: 'Водитель',
		group: 'main'
	}));

	await render(timeline({
		rows: manyRows,
		height: 400,
		view: 'week',
		hours: 'work'
	}));
	const area = scroller();

	area.scrollTop = 300;
	await frames();
	const top = area.scrollTop;

	expect(top).toBeGreaterThan(0);
	await userEvent.click(page.getByRole('button', { name: 'Вперёд' }));
	await frames();
	expect(Math.abs(area.scrollTop - top)).toBeLessThanOrEqual(1);
});

test('TM-6: после смены часов у левого края остаётся то же время', async () => {
	const early = makeTrip('early', 'Вокзал', 'bus-1', december(23, 8), december(23, 20));
	const props = { view: 'week', hours: 'events', columnWidth: 60 } as const;
	const screen = await render(timeline({ ...props, events: [early] }));

	// пятница, 10:00
	scroller().scrollLeft = (4 * 12 + 2) * 60;
	await frames();
	await screen.rerender(timeline({
		...props,
		events: [early, makeTrip('more', 'Вокзал', 'bus-2', december(24, 6), december(24, 9))]
	}));
	expect(hourLabels().slice(0, 14)).toEqual(hourRange(6, 20));
	expect(scroller().scrollLeft).toBe((4 * 14 + 4) * 60);
});

test('TM-12: «Сегодня» возвращает к началу и без смены периода', async () => {
	await render(timeline({ view: 'week' }));
	const start = scroller().scrollLeft;

	scroller().scrollLeft = 0;
	await userEvent.click(page.getByRole('button', { name: 'Сегодня' }));
	expect(start).toBeGreaterThan(0);
	expect(scroller().scrollLeft).toBe(start);
});

test('TM-12: лента, которую открыли спрятанной, встаёт на место, когда её показали', async () => {
	const show = (display: string) => <div style={{ display }}>{timeline({ view: 'week' })}</div>;
	const screen = await render(show('none'));

	await screen.rerender(show('block'));
	await expect.poll(() => scroller().scrollLeft).toBe((2 * 24 + 6) * 60);
	expect(rowElements()).toHaveLength(3);
});

test('TM-13: шапка со временем и столбец строк остаются на месте при прокрутке', async () => {
	const manyRows: readonly Bus[] = Array.from({ length: 30 }, (_, index) => ({
		id: `row-${String(index + 1)}`,
		title: `Автобус ${String(index + 101)}`,
		driver: 'Водитель',
		group: 'main'
	}));

	await render(timeline({
		rows: manyRows,
		height: 400,
		view: 'week',
		hours: 'work'
	}));
	const area = scroller();
	const headerTop = columnAt(0).getBoundingClientRect().top;

	area.scrollTop = 600;
	await frames();
	expect(Math.abs(columnAt(0).getBoundingClientRect().top - headerTop)).toBeLessThanOrEqual(1);
	const stableRow = pick(rowElements(), 0);
	const stableKey = stableRow.getAttribute('data-timeline-row') ?? '';
	const headLeft = rowHeadOf(stableRow).getBoundingClientRect().left;

	area.scrollLeft = 500;
	await frames();
	expect(Math.abs(rowHeadOf(rowOf(stableKey)).getBoundingClientRect().left - headLeft)).toBeLessThanOrEqual(1);
});

test('TM-13: текст длинного события виден, пока на экране есть часть события', async () => {
	const event = makeTrip('long', 'Длинный рейс', 'bus-1', december(23, 0), december(24));

	await render(timeline({
		view: 'day',
		hours: 'all',
		events: [event],
		columnWidth: 60
	}));
	const area = scroller();

	area.scrollLeft = area.scrollWidth;
	await frames();
	const eventElement = eventOf('long');
	const eventRect = eventElement.getBoundingClientRect();
	const areaRect = area.getBoundingClientRect();
	const headRect = rowHeadOf(rowOf('bus-1')).getBoundingClientRect();

	expect(eventRect.left).toBeLessThan(areaRect.right);
	expect(eventRect.right).toBeGreaterThan(headRect.right);
	const textRect = textRectOf(eventElement, 'Длинный рейс');

	expect(textRect.width).toBeGreaterThan(0);
	expect(textRect.left).toBeGreaterThanOrEqual(headRect.right - 1);
	expect(textRect.right).toBeLessThanOrEqual(areaRect.right + 1);
});

test('TM-6: ширину столбца сменили, пока лента спрятана: время у края то же', async () => {
	const at = (columnWidth: number, display: string) => (
		<div style={{ display }}>{timeline({ view: 'week', columnWidth })}</div>
	);
	const screen = await render(at(60, 'block'));

	scroller().scrollLeft = 4 * 24 * 60;
	await frames();
	await screen.rerender(at(60, 'none'));
	await frames();
	await screen.rerender(at(30, 'none'));
	await frames();
	await screen.rerender(at(30, 'block'));
	await expect.poll(() => scroller().scrollLeft).toBe(4 * 24 * 30);
});

test('TM-13: событие, до которого дошли клавишей Tab, не прячется под шапкой и столбцом строк', async () => {
	const rows = Array.from({ length: 40 }, (_, index) => ({ ...pick(defaultRows, 0), id: String(index) }));

	await render(timeline({
		view: 'week',
		rows,
		renderRow: ({ id }) => <a href='#row' data-link={id}>{id}</a>,
		events: [
			makeTrip('trip', 'Вокзал', '10', december(23, 8), december(23, 10)),
			makeTrip('late', 'Вокзал', '10', december(23, 11), december(23, 13))
		],
		onEventClick: vi.fn()
	}));
	scroller().scrollLeft = (2 * 24 + 8) * 60 + 100;
	scroller().scrollTop = 10 * 45 + 20;
	await frames();
	eventOf('late').focus({ preventScroll: true });
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	await frames();
	const corner = query('[data-timeline-corner]').getBoundingClientRect();
	const event = eventOf('trip');

	expect(document.activeElement).toBe(event);
	// у столбца, рамке фокуса место есть. Дальше, чем нужно, лента не едет
	expect(event.getBoundingClientRect().left - corner.right).toBeCloseTo(3, 0);
	expect(event.getBoundingClientRect().top).toBeGreaterThanOrEqual(corner.bottom);

	// столбец строк и так на месте, лента по времени стоит
	const left = scroller().scrollLeft;

	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	await frames();
	expect(document.activeElement).toBe(query('[data-link="10"]'));
	expect(scroller().scrollLeft).toBe(left);
});

test('TM-13: нажатие мышью ленту не сдвигает', async () => {
	const onEventClick = vi.fn();

	await render(timeline({
		view: 'week',
		events: [makeTrip('trip', 'Вокзал', 'bus-1', december(23, 8), december(23, 12))],
		onEventClick
	}));
	const left = (2 * 24 + 9) * 60;

	scroller().scrollLeft = left;
	await frames();
	await userEvent.click(eventOf('trip'), { position: { x: 200, y: 10 } });
	expect(onEventClick).toHaveBeenCalledOnce();
	expect(scroller().scrollLeft).toBe(left);
});

test('TM-14: height fill занимает место страницы, но не меньше 300px, число задаёт высоту', async () => {
	const view = (height: TimelineProps<Trip, Bus>['height'], pageHeight: number) => (
		<div
			data-testid='page'
			style={{ width: 1000, height: pageHeight, display: 'flex', flexDirection: 'column' }}
		>
			<Timeline<Trip, Bus>
				rows={defaultRows}
				getRowKey={getRowKey}
				renderRow={renderRow}
				getEventKey={getEventKey}
				getStart={getStart}
				getEnd={getEnd}
				getEventRow={getEventRow}
				events={noEvents}
				defaultDate={base}
				height={height}
			/>
		</div>
	);
	const rootHeight = () => {
		const root = query('[data-testid="page"]').firstElementChild;

		if (!(root instanceof HTMLElement)) {
			throw new Error('Корень ленты не найден');
		}

		return root.getBoundingClientRect().height;
	};
	const screen = await render(view('fill', 500));

	expect(Math.abs(rootHeight() - 500)).toBeLessThanOrEqual(1);
	await screen.rerender(view(350, 500));
	expect(Math.abs(rootHeight() - 350)).toBeLessThanOrEqual(1);
	await screen.rerender(view('fill', 200));
	expect(Math.abs(rootHeight() - 300)).toBeLessThanOrEqual(1);
	await screen.rerender(view(undefined, 500));
	expect(Math.abs(rootHeight() - 500)).toBeLessThanOrEqual(1);
});

test('TM-15: rowHeaderWidth задаёт ширину столбца строк и не шире 40%', async () => {
	const screen = await render(timeline({ view: 'day' }));
	const headWidth = () => rowHeadOf(rowOf('bus-1')).getBoundingClientRect().width;

	expect(Math.abs(headWidth() - 200)).toBeLessThanOrEqual(1);
	await screen.rerender(timeline({ view: 'day', rowHeaderWidth: 120 }));
	expect(Math.abs(headWidth() - 120)).toBeLessThanOrEqual(1);
	await screen.rerender(timeline({ view: 'day', rowHeaderWidth: 600 }));
	expect(Math.abs(headWidth() - 400)).toBeLessThanOrEqual(1);
});

test('SD-17: между событием и линиями сетки зазор, а у продолжения за границей периода его нет', async () => {
	const events = [
		makeTrip('a', 'Аэропорт', 'bus-1', december(23, 8), december(23, 9)),
		makeTrip('b', 'Вокзал', 'bus-1', december(23, 9), december(23, 10)),
		makeTrip('before', 'Ремонт', 'bus-2', december(22, 8), december(23, 8)),
		makeTrip('after', 'Экскурсия', 'bus-2', december(23, 10), december(24, 8))
	];
	const screen = await render(timeline({ view: 'day', hours: 'all', events }));
	const track = trackOf(rowOf('bus-1')).getBoundingClientRect();
	const [a, b, before, after] = events.map(({ id }) => eventOf(id).getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect, DOMRect];

	// слева ещё линия столбца в 1px
	expect(a.left - (track.left + track.width / 24 * 8)).toBeCloseTo(4, 0);
	expect(a.top - track.top).toBeCloseTo(3, 0);
	expect(b.left - a.right).toBeCloseTo(7, 0);
	expect(before.left - track.left).toBeCloseTo(0, 0);
	expect(track.left + track.width / 24 * 8 - before.right).toBeCloseTo(3, 0);
	expect(track.right - after.right).toBeCloseTo(0, 0);

	// узкий столбец: зазор не съедает событие
	await screen.rerender(timeline({
		view: 'week', hours: 'all', columnWidth: 20, events: [
			makeTrip('a', 'Аэропорт', 'bus-1', december(23, 8), december(23, 8, 30))
		]
	}));
	expect(eventOf('a').getBoundingClientRect().width).toBeGreaterThanOrEqual(7);
});
