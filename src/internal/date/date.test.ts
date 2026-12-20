import { afterEach, expect, test, vi } from 'vitest';

import {
	addMonths,
	createDate,
	DateUnit,
	endOf,
	getMonthDays,
	getWeekNumber,
	isWithin,
	moveDate,
	startOf,
	toUnitNumber
} from './date';

afterEach(() => {
	vi.unstubAllEnvs();
});

/** Местное время записью `2026-12-19 10:30`. */
const show = (date: Date) => {
	const two = (value: number) => String(value).padStart(2, '0');

	const day = [String(date.getFullYear()).padStart(4, '0'), two(date.getMonth() + 1), two(date.getDate())].join('-');

	return `${day} ${two(date.getHours())}:${two(date.getMinutes())}`;
};

test('год меньше ста не превращается в двадцатый век', () => {
	expect(show(createDate(26, 0, 5))).toBe('0026-01-05 00:00');
});

test.each([
	['America/Santiago', 2026, 8, 6],
	['Africa/Cairo', 2026, 3, 24],
	['Asia/Beirut', 2026, 2, 29]
])('%s: в день без полуночи остаётся этот же день', (zone, year, month, day) => {
	vi.stubEnv('TZ', zone);

	const date = createDate(year, month, day);

	expect(date.getHours()).toBe(1);
	expect([date.getMonth(), date.getDate()]).toEqual([month, day]);
	// соседние дни в сетке не повторяются и не теряются
	expect(new Set(getMonthDays(date).map((cell) => toUnitNumber(cell, DateUnit.Day))).size).toBe(42);
});

test('в день, когда часы переводят в полночь назад, месяц заканчивается его последней секундой', () => {
	vi.stubEnv('TZ', 'Africa/Cairo');

	const end = endOf(createDate(2024, 9, 15), DateUnit.Month);

	expect(end.getTime() + 1000).toBe(createDate(2024, 10, 1).getTime());
	expect(show(end)).toBe('2024-10-31 23:59');
});

test.each([
	[createDate(2026, 0, 31), 1, '2026-02-28'],
	[createDate(2024, 0, 31), 1, '2024-02-29'],
	[createDate(2026, 11, 31), 2, '2027-02-28'],
	[createDate(2026, 2, 31), -1, '2026-02-28'],
	[createDate(2024, 1, 29), 12, '2025-02-28']
])('сдвиг на месяцы не перескакивает через короткий месяц: %s %i', (date, count, expected) => {
	expect(show(addMonths(date, count))).toBe(`${expected} 00:00`);
});

test('сетка месяца: шесть недель с понедельника', () => {
	const days = getMonthDays(createDate(2026, 11, 19));

	expect(days).toHaveLength(42);
	expect(show(days[0] as Date)).toBe('2026-11-30 00:00');
	expect(show(days[41] as Date)).toBe('2027-01-10 00:00');
	// месяц, который начинается с понедельника, стоит с первой строки
	expect(show(getMonthDays(createDate(2026, 5, 1))[0] as Date)).toBe('2026-06-01 00:00');
});

test.each([
	[createDate(2026, 11, 28), 53],
	[createDate(2027, 0, 3), 53],
	[createDate(2027, 0, 4), 1],
	[createDate(2024, 11, 30), 1],
	[createDate(2026, 0, 1), 1],
	[createDate(2026, 11, 13), 50]
])('номер недели: %s это %i', (date, expected) => {
	expect(getWeekNumber(date)).toBe(expected);
});

test('начало и конец дня, месяца и года', () => {
	const date = createDate(2024, 1, 10, 15, 30);

	expect(show(startOf(date, DateUnit.Day))).toBe('2024-02-10 00:00');
	expect(show(startOf(date, DateUnit.Month))).toBe('2024-02-01 00:00');
	expect(show(startOf(date, DateUnit.Year))).toBe('2024-01-01 00:00');
	expect(endOf(date, DateUnit.Month)).toEqual(new Date(2024, 1, 29, 23, 59, 59));
	expect(endOf(date, DateUnit.Year)).toEqual(new Date(2024, 11, 31, 23, 59, 59));
});

test('граница внутри месяца оставляет доступным сам месяц, но не все его дни', () => {
	const limits = { min: createDate(2026, 4, 15, 12), max: createDate(2026, 7, 10) };

	expect(isWithin(createDate(2026, 4, 14), limits, DateUnit.Day)).toBe(false);
	expect(isWithin(createDate(2026, 4, 15), limits, DateUnit.Day)).toBe(true);
	expect(isWithin(createDate(2026, 7, 10, 23), limits, DateUnit.Day)).toBe(true);
	expect(isWithin(createDate(2026, 4, 1), limits, DateUnit.Month)).toBe(true);
	expect(isWithin(createDate(2026, 3, 30), limits, DateUnit.Month)).toBe(false);
	expect(isWithin(createDate(2026, 8, 1), limits, DateUnit.Month)).toBe(false);
	expect(isWithin(createDate(2026, 0, 1), limits, DateUnit.Year)).toBe(true);
});

test.each([
	[DateUnit.Day, 'ArrowLeft', false, '2026-12-18'],
	[DateUnit.Day, 'ArrowDown', false, '2026-12-26'],
	[DateUnit.Day, 'Home', false, '2026-12-14'],
	[DateUnit.Day, 'End', false, '2026-12-20'],
	[DateUnit.Day, 'PageDown', false, '2027-01-19'],
	[DateUnit.Day, 'PageUp', true, '2025-12-19'],
	[DateUnit.Month, 'ArrowRight', false, '2027-01-19'],
	[DateUnit.Month, 'ArrowUp', false, '2026-08-19'],
	[DateUnit.Month, 'Home', false, '2026-01-19'],
	[DateUnit.Month, 'End', false, '2026-12-19'],
	[DateUnit.Month, 'PageUp', false, '2025-12-19'],
	[DateUnit.Year, 'ArrowDown', false, '2030-12-19'],
	[DateUnit.Year, 'Home', false, '2020-12-19'],
	[DateUnit.Year, 'End', false, '2029-12-19'],
	[DateUnit.Year, 'PageDown', false, '2036-12-19']
] as const)('клавиши: %s, %s, Shift %s', (unit, key, shift, expected) => {
	expect(show(moveDate(createDate(2026, 11, 19), key, unit, shift) as Date)).toBe(`${expected} 00:00`);
});

test('чужая клавиша никуда не ведёт', () => {
	expect(moveDate(createDate(2026, 11, 19), 'a', DateUnit.Day, false)).toBeNull();
});
