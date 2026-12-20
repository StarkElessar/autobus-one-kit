import { afterEach, expect, test, vi } from 'vitest';

import { createDate } from './date';
import { findNearest, getDayTimes, getDurations } from './minutes';

const day = createDate(2026, 11, 19);

const texts = (entries: { text: string }[]) => entries.map(({ text }) => text);

afterEach(() => {
	vi.unstubAllEnvs();
});

test('часа, который весной перескочили, в списке нет', () => {
	vi.stubEnv('TZ', 'Europe/Berlin');

	expect(texts(getDayTimes(createDate(2026, 2, 29), 30)).slice(2, 6)).toEqual(['01:00', '01:30', '03:00', '03:30']);
});

test('время суток не доходит до 24:00', () => {
	expect(texts(getDayTimes(day, 30))).toHaveLength(48);
	expect(texts(getDayTimes(day, 30)).slice(0, 3)).toEqual(['00:00', '00:30', '01:00']);
	expect(texts(getDayTimes(day, 7)).slice(-1)).toEqual(['23:55']);
});

test('шаг длительности растёт', () => {
	const all = texts(getDurations({ min: 0, max: 6000 }));
	const after = (text: string) => all[all.indexOf(text) + 1];

	expect(['00:00', '00:55', '01:00', '03:50', '04:00', '09:30', '10:00', '99:00'].map(after))
		.toEqual(['00:05', '01:00', '01:10', '04:00', '04:30', '10:00', '11:00', '100:00']);
	expect(all[all.length - 1]).toBe('100:00');
});

test('до нуля шаг такой же, как после', () => {
	const all = getDurations({ min: -720, max: 720 }).map(({ id }) => Number(id));

	expect(all.filter((id) => id < 0).map((id) => -id).reverse()).toEqual(all.filter((id) => id > 0));
});

test('постоянный шаг, начало не кратно шагу', () => {
	expect(texts(getDurations({ min: 10, max: 60, step: 15 }))).toEqual(['00:10', '00:15', '00:30', '00:45', '01:00']);
	// шаг 0 не должен подвесить страницу
	expect(getDurations({ min: 0, max: 3, step: 0 })).toHaveLength(4);
});

test('ближайший пункт', () => {
	const entries = getDayTimes(day, 30);

	expect(findNearest(entries, 545)).toBe(540);
	expect(findNearest(entries, 556)).toBe(570);
	expect(findNearest(entries, 555)).toBe(540);
	expect(findNearest(entries, 1439)).toBe(1410);
	expect(findNearest(entries, null)).toBeNull();
	expect(findNearest([], 5)).toBeNull();
});
