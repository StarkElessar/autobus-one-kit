import { expect, test } from 'vitest';

import { createAxis } from '#internal/schedule/schedule-axis';
import { dayMs, hourMs } from '#internal/schedule/wall-time';

import { type EventEdge, moveSpan, resizeSpan, toChange } from './event-change';
import { getAgendaDays } from './get-agenda-days';
import { placeInColumns, placeInRows, type ShownEvent } from './place-events';

const wall = (day: number, hours = 0, minutes = 0) => Date.UTC(2026, 11, day, hours, minutes);
const span = (start: number, end: number) => ({ start, end });
const shown = (key: string, start: number, end: number): ShownEvent<string> => ({
	event: key,
	key,
	dates: { start: null, end: null },
	span: span(start, end)
});
const week = createAxis({ start: wall(21), days: 7, from: 6, to: 21, isDaily: false });
const month = createAxis({ start: wall(21), days: 14, from: 0, to: 24, isDaily: true });

test('SH-4: событие делится по дням, спрятанные часы обрезают край', () => {
	const read = (...events: Array<ShownEvent<string>>) => placeInColumns(week, events)
		.flatMap((pieces, day) => pieces.map(({ cells, isCutStart, isCutEnd }) => [day, cells.from, cells.to, isCutStart, isCutEnd]));

	expect(read(shown('a', wall(21, 8, 10), wall(21, 8, 40)))).toEqual([[0, 4, 6, false, false]]);
	expect(read(shown('a', wall(21, 20), wall(22, 7)))).toEqual([[0, 28, 30, false, true], [1, 0, 2, true, false]]);
	// утро спрятано: кусок один, но край у него обрезан
	expect(read(shown('a', wall(21, 20), wall(22, 5)))).toEqual([[0, 28, 30, false, true]]);
	expect(read(shown('a', wall(21, 20), wall(21, 21)))).toEqual([[0, 28, 30, false, false]]);
	// ровно с первой видимой строки: край настоящий
	expect(read(shown('a', wall(21, 6), wall(21, 7)))).toEqual([[0, 0, 2, false, false]]);
});

test('SH-5: ширину делят только пересекающиеся', () => {
	const pieces = placeInColumns(week, [
		shown('c', wall(21, 10), wall(21, 11)),
		shown('a', wall(21, 8), wall(21, 9)),
		shown('b', wall(21, 8, 30), wall(21, 10, 30)),
		shown('d', wall(21, 11), wall(21, 12))
	])[0];

	expect(pieces?.map(({ item, lane, lanes }) => [item.key, lane, lanes])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 0, 1]]);

	// длинное держит группу, даже если короткое внутри него уже кончилось
	const [nested] = placeInColumns(week, [
		shown('a', wall(21, 8), wall(21, 12)),
		shown('b', wall(21, 8, 30), wall(21, 9)),
		shown('c', wall(21, 10), wall(21, 11))
	]);

	expect(nested?.map(({ item, lane, lanes }) => [item.key, lane, lanes])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 1, 2]]);
});

test('SH-7: событие продолжается на следующей неделе', () => {
	const weeks = placeInRows(month, [shown('a', wall(26), wall(30))], 7);

	expect(weeks.map((pieces) => pieces.map(({ cells, isCutStart, isCutEnd }) => ({ ...cells, isCutStart, isCutEnd })))).toEqual([
		[{ from: 5, to: 7, isCutStart: false, isCutEnd: true }],
		[{ from: 0, to: 2, isCutStart: true, isCutEnd: false }]
	]);
});

test('SH-9: время события в каждом его дне', () => {
	const axis = createAxis({ start: wall(23), days: 7, from: 0, to: 24, isDaily: true });
	const read = (start: number, end: number) => getAgendaDays(axis, [shown('a', start, end)])
		.flatMap(({ day, items }) => items.map((item) => [day.getDate(), item.start, item.end, item.isWholeDay]));

	expect(read(wall(23, 22), wall(25, 6))).toEqual([[23, 1320, null, false], [24, null, null, true], [25, null, 360, false]]);
	expect(read(wall(23, 22), wall(24))).toEqual([[23, 1320, 1440, false]]);
	expect(read(wall(23), wall(23, 23, 59))).toEqual([[23, 0, 1439, true]]);
	expect(read(wall(23, 9), wall(23, 8))).toEqual([[23, 540, 480, false]]);
	// конец на прошлых днях: часы конца, а не минус
	expect(read(wall(24, 9), wall(23, 8))).toEqual([[24, 540, 480, false]]);
	expect(read(wall(22, 9), wall(23))).toEqual([]);
	// без длительности, в полночь
	expect(read(wall(23), wall(23))).toEqual([[23, 0, 0, false]]);
	expect(read(-Infinity, wall(23, 8))).toEqual([[23, null, 480, false]]);
});

test('SH-14: перенос оставляет минуты и длительность', () => {
	expect(moveSpan(span(wall(23, 8, 10), wall(23, 9)), hourMs / 2)).toEqual(span(wall(23, 8, 40), wall(23, 9, 30)));
});

test('SH-14: перенос через весенний перевод часов не меняет края местами', () => {
	const at = (hours: number, minutes = 0) => new Date(Date.UTC(2026, 2, 28, hours, minutes));
	const before = span(Date.UTC(2026, 2, 28, 2, 30), Date.UTC(2026, 2, 28, 3));
	const { start, end } = toChange({ start: at(1, 30), end: at(2) }, before, moveSpan(before, dayMs), 'Europe/Berlin');

	// 29 марта в 02:00 сразу 03:00: начало сдвигается на 03:30
	expect(start.toISOString()).toBe('2026-03-29T01:30:00.000Z');
	expect(end.toISOString()).toBe('2026-03-29T02:00:00.000Z');
});

const halfHour = hourMs / 2;
const resize = (edge: EventEdge, cell: number, cellMs: number, start: number, end: number) =>
	resizeSpan(span(start, end), { edge, cell, cellMs });

test('SH-15: край встаёт на границу получаса', () => {
	const [start, end] = [wall(23, 8, 10), wall(23, 9, 40)];

	expect(resize('end', wall(23, 10), halfHour, start, end)).toEqual(span(start, wall(23, 10, 30)));
	expect(resize('end', wall(23, 6), halfHour, start, end)).toEqual(span(start, wall(23, 8, 30)));
	expect(resize('end', wall(23, 9, 30), halfHour, start, end)).toEqual(span(start, end));
	expect(resize('start', wall(23, 7), halfHour, start, end)).toEqual(span(wall(23, 7), end));
	expect(resize('start', wall(23, 12), halfHour, start, end)).toEqual(span(wall(23, 9, 30), end));
	expect(resize('start', wall(23, 8), halfHour, start, end)).toEqual(span(start, end));
	// ровно на границе: последняя ячейка та, что перед ней
	expect(resize('end', wall(23, 9), halfHour, start, wall(23, 9, 30))).toEqual(span(start, wall(23, 9, 30)));
	// конец по ошибке раньше начала: край всё равно под указателем
	expect(resize('start', wall(23, 9, 30), halfHour, wall(23, 10), wall(23, 9))).toEqual(span(wall(23, 9, 30), wall(23, 9)));
});

test('SH-15: по дням меняется день, время края остаётся', () => {
	const [start, end] = [wall(23, 22), wall(25, 6)];

	expect(resize('end', wall(27), dayMs, start, end)).toEqual(span(start, wall(27, 6)));
	expect(resize('start', wall(21), dayMs, start, end)).toEqual(span(wall(21, 22), end));
	// в один день не сжать: 06:00 раньше 22:00
	expect(resize('end', wall(23), dayMs, start, end)).toEqual(span(start, wall(24, 6)));
	expect(resize('start', wall(25), dayMs, start, end)).toEqual(span(wall(24, 22), end));
	// полночь это конец предыдущего дня
	expect(resize('end', wall(24), dayMs, wall(23), wall(24))).toEqual(span(wall(23), wall(25)));
});
