import { expect, test } from 'vitest';

import { packLanes } from '#internal/schedule/pack-lanes';
import { createAxis, getAxisPosition, getSpanCells } from '#internal/schedule/schedule-axis';

const wall = (day: number, hours = 0, minutes = 0, seconds = 0) => Date.UTC(2026, 11, day, hours, minutes, seconds);
const week = createAxis({ start: wall(21), days: 7, from: 6, to: 21, isDaily: false });
const month = createAxis({ start: wall(1), days: 31, from: 0, to: 24, isDaily: true });

test('TM-3: ячейки оси', () => {
	expect(week.cells).toBe(7 * 15 * 2);
	expect(month.cells).toBe(31);
});

test('TM-4: событие занимает целые ячейки', () => {
	expect(getSpanCells(week, wall(21, 8, 10), wall(21, 8, 40))).toEqual({ from: 4, to: 6 });
	expect(getSpanCells(week, wall(21, 8), wall(21, 9))).toEqual({ from: 4, to: 6 });
	expect(getSpanCells(month, wall(3, 8), wall(4))).toEqual({ from: 2, to: 3 });
	expect(getSpanCells(month, wall(3), wall(3, 23, 59, 59))).toEqual({ from: 2, to: 3 });
	expect(getSpanCells(month, wall(3, 22), wall(4, 0, 1))).toEqual({ from: 2, to: 4 });
});

test('SD-6: часть события вне видимых часов', () => {
	// с 20:00 до 08:00 следующего дня: час вечером и два утром
	expect(getSpanCells(week, wall(21, 20), wall(22, 8))).toEqual({ from: 28, to: 34 });
	expect(getSpanCells(week, wall(21, 22), wall(22, 5))).toBeNull();
	expect(getSpanCells(week, wall(21, 21), wall(21, 23))).toBeNull();
	expect(getSpanCells(week, wall(20, 10), wall(20, 12))).toBeNull();
	expect(getSpanCells(week, wall(28, 10), wall(28, 12))).toBeNull();
});

test('SD-8: края периода и конец не позже начала', () => {
	expect(getSpanCells(week, -Infinity, wall(21, 7))).toEqual({ from: 0, to: 2 });
	expect(getSpanCells(week, wall(27, 20), Infinity)).toEqual({ from: 208, to: 210 });
	expect(getSpanCells(week, wall(21, 8), wall(21, 8))).toEqual({ from: 4, to: 5 });
	expect(getSpanCells(week, wall(21, 8, 10), wall(21, 7))).toEqual({ from: 4, to: 5 });
	expect(getSpanCells(week, wall(21, 22), wall(21, 22))).toBeNull();
	expect(getSpanCells(week, wall(28), wall(28))).toBeNull();
});

test('SD-16: место времени на оси', () => {
	expect(getAxisPosition(week, wall(21, 6))).toBe(0);
	expect(getAxisPosition(week, wall(21, 7, 15))).toBe(2.5);
	expect(getAxisPosition(week, wall(21, 5))).toBeNull();
	expect(getAxisPosition(week, wall(21, 21))).toBeNull();
	expect(getAxisPosition(week, wall(28, 8))).toBeNull();
});

test('TM-5: дорожки', () => {
	const read = (...spans: [number, number][]) => packLanes(spans.map(([from, to]) => ({ from, to })));

	expect(read([0, 2], [2, 4], [1, 3], [3, 5])).toEqual({ lanes: [0, 0, 1, 1], count: 2 });
	expect(read([0, 10], [1, 2], [2, 3])).toEqual({ lanes: [0, 1, 1], count: 2 });
	// порядок страницы не важен: дорожки раздаются по времени
	expect(read([4, 6], [0, 5])).toEqual({ lanes: [1, 0], count: 2 });
	expect(read()).toEqual({ lanes: [], count: 0 });
});
