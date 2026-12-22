import { expect, test } from 'vitest';

import { compareSortValues } from './compare-sort-values';

const collator = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });
const sorted = (values: unknown[], direction: 'asc' | 'desc' = 'asc') =>
	[...values].sort((left, right) => compareSortValues(left, right, direction, collator));

test('TL-7: числа сравниваются по значению, вместе с отрицательными и дробными', () => {
	expect(sorted([3, -5, 1.5, 10, -0.5])).toEqual([-5, -0.5, 1.5, 3, 10]);
	expect(sorted([3, -5, 10], 'desc')).toEqual([10, 3, -5]);
});

test('TL-7: ложь раньше истины, пустые в конце', () => {
	expect(sorted([true, null, false, true])).toEqual([false, true, true, null]);
	expect(sorted([true, null, false], 'desc')).toEqual([null, true, false]);
});

test('TL-7: даты и строки дат ISO по времени', () => {
	expect(sorted(['2026-03-01', '2025-12-31', '2026-01-15'])).toEqual(['2025-12-31', '2026-01-15', '2026-03-01']);
	expect(sorted([new Date(2026, 1, 1), new Date(2025, 0, 1)])).toEqual([new Date(2025, 0, 1), new Date(2026, 1, 1)]);
});

test('TL-7: даты и строки дат вперемешку сравниваются по времени', () => {
	const january = new Date(2026, 0, 1);

	expect(sorted(['2026-02-01', january])).toEqual([january, '2026-02-01']);
	expect(sorted([january, '2025-12-01'])).toEqual(['2025-12-01', january]);
});

test('TL-7: строка из пробелов считается пустой', () => {
	expect(sorted(['   ', 'а', 'б'])).toEqual(['а', 'б', '   ']);
});

test('TL-7: NaN считается пустым и не ломает порядок остальных', () => {
	expect(sorted([3, Number.NaN, 1, 2])).toEqual([1, 2, 3, Number.NaN]);
	expect(sorted([3, Number.NaN, 1, 2], 'desc')).toEqual([Number.NaN, 3, 2, 1]);
	expect(sorted([new Date(Number.NaN), new Date(2026, 0, 1)])).toEqual([new Date(2026, 0, 1), new Date(Number.NaN)]);
});

test('TL-7: день без времени это местная полночь, как на экране', () => {
	expect(compareSortValues('2026-01-10', new Date(2026, 0, 10), 'asc', collator)).toBe(0);
	expect(sorted(['2026-01-10T02:00', '2026-01-10'])).toEqual(['2026-01-10', '2026-01-10T02:00']);
});
