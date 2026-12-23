import { expect, test, vi } from 'vitest';

import { formatEventTime } from './event-time';
import { getScheduleRange, getScheduleTitle, moveScheduleDate } from './schedule-range';
import { getVisibleHours } from './visible-hours';
import { fromWallTime, toWallTime } from './wall-time';

const wall = (day: number, hours = 0, minutes = 0) => Date.UTC(2026, 11, day, hours, minutes);
const week = { start: wall(21), end: wall(28) };
const work = { workDayStart: 6, workDayEnd: 21 };

test('SD-5: время пояса туда и обратно', () => {
	const date = new Date(Date.UTC(2026, 11, 23, 20));

	expect(toWallTime(date, 'Asia/Yekaterinburg')).toBe(wall(24, 1));
	expect(fromWallTime(wall(24, 1), 'Asia/Yekaterinburg')).toEqual(date);
	expect(toWallTime(date, 'Asia/Kolkata')).toBe(wall(24, 1, 30));
	expect(toWallTime(new Date(2026, 11, 23, 8, 15), undefined)).toBe(wall(23, 8, 15));
	expect(fromWallTime(wall(23, 8, 15), undefined)).toEqual(new Date(2026, 11, 23, 8, 15));
});

test('SD-5: перевод часов', () => {
	const berlin = 'Europe/Berlin';

	// 29 марта 2026 в 02:00 часы переводят на 03:00
	expect(toWallTime(new Date(Date.UTC(2026, 2, 29, 0, 59)), berlin)).toBe(Date.UTC(2026, 2, 29, 1, 59));
	expect(toWallTime(new Date(Date.UTC(2026, 2, 29, 1)), berlin)).toBe(Date.UTC(2026, 2, 29, 3));
	expect(fromWallTime(Date.UTC(2026, 2, 29, 0), berlin)).toEqual(new Date(Date.UTC(2026, 2, 28, 23)));
	expect(fromWallTime(Date.UTC(2026, 2, 29, 3), berlin)).toEqual(new Date(Date.UTC(2026, 2, 29, 1)));
	expect(fromWallTime(Date.UTC(2026, 9, 25, 4), berlin)).toEqual(new Date(Date.UTC(2026, 9, 25, 3)));
});

test('SD-4: период дня, недели и месяца', () => {
	const date = new Date(2026, 11, 23, 15, 30);

	expect(getScheduleRange(date, 'day')).toEqual({ start: new Date(2026, 11, 23), end: new Date(2026, 11, 23) });
	expect(getScheduleRange(date, 'week')).toEqual({ start: new Date(2026, 11, 21), end: new Date(2026, 11, 27) });
	expect(getScheduleRange(new Date(2026, 11, 27), 'week').start).toEqual(new Date(2026, 11, 21));
	expect(getScheduleRange(date, 'month')).toEqual({ start: new Date(2026, 11, 1), end: new Date(2026, 11, 31) });
});

test('SD-2: шаг назад и вперёд', () => {
	expect(moveScheduleDate(new Date(2026, 11, 31), 'day', 1)).toEqual(new Date(2027, 0, 1));
	expect(moveScheduleDate(new Date(2026, 11, 23), 'week', -1)).toEqual(new Date(2026, 11, 16));
	expect(moveScheduleDate(new Date(2027, 0, 31), 'month', 1)).toEqual(new Date(2027, 1, 28));
});

test('SD-3: название периода', () => {
	const date = new Date(2026, 11, 23);

	expect(getScheduleTitle(date, 'day', 'ru')).toBe('среда, 23 декабря 2026 г.');
	expect(getScheduleTitle(date, 'week', 'ru')).toBe('21.12.2026 - 27.12.2026');
	expect(getScheduleTitle(date, 'month', 'ru')).toBe('Декабрь 2026');
});

test('SD-6: видимые часы', () => {
	const spans = [{ start: wall(21, 9, 10), end: wall(21, 12) }, { start: wall(23, 7, 40), end: wall(23, 18, 20) }];

	expect(getVisibleHours({ hours: 'all', spans, range: week, ...work })).toEqual({ from: 0, to: 24 });
	expect(getVisibleHours({ hours: 'work', spans, range: week, ...work })).toEqual({ from: 6, to: 21 });
	expect(getVisibleHours({ hours: 'events', spans, range: week, ...work })).toEqual({ from: 7, to: 19 });
	// часы наоборот ничего бы не показали
	expect(getVisibleHours({ hours: 'work', spans, range: week, workDayStart: 21, workDayEnd: 6 })).toEqual({ from: 0, to: 24 });
});

test('SD-7: события через полночь и без событий', () => {
	const read = (start: number, end: number) =>
		getVisibleHours({ hours: 'events', spans: [{ start, end }], range: week, ...work });

	expect(getVisibleHours({ hours: 'events', spans: [], range: week, ...work })).toEqual({ from: 0, to: 24 });
	expect(read(wall(22, 22), wall(23, 6))).toEqual({ from: 0, to: 24 });
	expect(read(wall(22, 10), wall(23))).toEqual({ from: 10, to: 24 });
	expect(read(wall(22, 10), Date.UTC(2026, 11, 22, 23, 59, 59))).toEqual({ from: 10, to: 24 });
	// событие вне периода часы не расширяет
	expect(read(wall(10, 3), wall(10, 4))).toEqual({ from: 0, to: 24 });
	// из ночи перед периодом виден только хвост
	expect(read(wall(20, 22), wall(21, 6))).toEqual({ from: 0, to: 6 });
	expect(read(wall(22, 10), wall(22, 10))).toEqual({ from: 10, to: 11 });
});

test('SD-5: время, которого в поясе нет, сдвигается вперёд, из двух одинаковых берётся первое', () => {
	const berlin = 'Europe/Berlin';
	const saoPaulo = 'America/Sao_Paulo';

	expect(fromWallTime(Date.UTC(2026, 2, 29, 2, 30), berlin)).toEqual(new Date(Date.UTC(2026, 2, 29, 1, 30)));
	expect(fromWallTime(Date.UTC(2026, 9, 25, 2, 30), berlin)).toEqual(new Date(Date.UTC(2026, 9, 25, 0, 30)));
	// 4 ноября 2018 в Сан-Паулу после 23:59 сразу 01:00, а 18 февраля 23:00 бывает дважды
	expect(fromWallTime(Date.UTC(2018, 10, 4), saoPaulo)).toEqual(new Date(Date.UTC(2018, 10, 4, 3)));
	expect(fromWallTime(Date.UTC(2018, 10, 4, 1, 30), saoPaulo)).toEqual(new Date(Date.UTC(2018, 10, 4, 3, 30)));
	expect(fromWallTime(Date.UTC(2018, 1, 17, 23, 30), saoPaulo)).toEqual(new Date(Date.UTC(2018, 1, 18, 1, 30)));
});

test('SD-10: время события строкой', () => {
	const read = (start: Date | null, end: Date | null) => formatEventTime(start, end, undefined);

	expect(read(new Date(2026, 11, 23, 8), new Date(2026, 11, 23, 10, 30))).toBe('08:00 - 10:30');
	expect(read(new Date(2026, 11, 23, 22), new Date(2026, 11, 24, 6))).toBe('23.12.2026 22:00 - 24.12.2026 06:00');
	expect(read(new Date(2026, 11, 23, 22), null)).toBe('23.12.2026 22:00 - …');
	expect(read(null, new Date(2026, 11, 23, 22))).toBe('… - 23.12.2026 22:00');
	expect(read(null, null)).toBe('');
	expect(formatEventTime(
		new Date(Date.UTC(2026, 11, 23, 3)),
		new Date(Date.UTC(2026, 11, 23, 5)),
		'Asia/Yekaterinburg'
	)).toBe('08:00 - 10:00');
});

test('SD-10: время пояса, которого в поясе браузера в этот день нет', () => {
	// в Берлине 29 марта 2026 после 01:59 сразу 03:00
	vi.stubEnv('TZ', 'Europe/Berlin');

	const text = formatEventTime(
		new Date(Date.UTC(2026, 2, 28, 21, 30)),
		new Date(Date.UTC(2026, 2, 29, 0)),
		'Asia/Yekaterinburg'
	);

	vi.unstubAllEnvs();
	expect(text).toBe('02:30 - 05:00');
});

test('SD-8: конец по ошибке раньше периода часы не теряет', () => {
	const spans = [{ start: wall(23, 8), end: wall(23, 10) }, { start: wall(23, 5), end: wall(20, 10) }];
	const range = { start: wall(23), end: wall(24) };

	expect(getVisibleHours({ hours: 'events', spans, range, ...work })).toEqual({ from: 5, to: 10 });
});

test('SD-6: событие за краем периода считается до края, соседнее не считается', () => {
	const range = { start: wall(23), end: wall(24) };
	const find = (start: number, end: number) =>
		getVisibleHours({ hours: 'events', spans: [{ start: wall(23, 8), end: wall(23, 10) }, { start, end }], range, ...work });

	expect(find(wall(23, 20), wall(24, 3))).toEqual({ from: 8, to: 24 });
	expect(find(wall(22, 20), wall(23, 3))).toEqual({ from: 0, to: 10 });
	expect(find(wall(24), wall(24, 3))).toEqual({ from: 8, to: 10 });
	expect(find(wall(22, 20), wall(23))).toEqual({ from: 8, to: 10 });
});
