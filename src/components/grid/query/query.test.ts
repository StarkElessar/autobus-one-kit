import { expect, test } from 'vitest';

import { checkGridQuery, getPageCount, getPageNumbers, type GridQuery, type GridSort, toggleSort } from './query';

const columns = [
	{ id: 'id', cell: () => null, groupValue: () => null },
	{ id: 'note', sortable: false, cell: () => null },
	{ id: 'sum', hidden: true, cell: () => null, groupValue: () => null }
];
const defaults: GridQuery = { page: 1, pageSize: 50, sort: { columnId: 'id', direction: 'desc' } };

test('сортировка по клику: вверх, вниз, снята', () => {
	const first = toggleSort(null, 'id');
	const second = toggleSort(first, 'id');

	expect(first).toEqual({ columnId: 'id', direction: 'asc' });
	expect(second).toEqual({ columnId: 'id', direction: 'desc' });
	expect(toggleSort(second, 'id')).toBeNull();
	expect(toggleSort(second, 'sum')).toEqual({ columnId: 'sum', direction: 'asc' });
});

test('текущая страница стоит между соседними', () => {
	expect(getPageCount(0, 20)).toBe(1);
	expect(getPageCount(60, 20)).toBe(3);
	expect(getPageCount(61, 20)).toBe(4);
	expect(getPageNumbers(1, 1, 3)).toEqual([1]);
	expect(getPageNumbers(2, 2, 3)).toEqual([1, 2]);
	expect(getPageNumbers(1, 25, 3)).toEqual([1, 2, 3]);
	expect(getPageNumbers(2, 25, 3)).toEqual([1, 2, 3]);
	expect(getPageNumbers(3, 25, 3)).toEqual([2, 3, 4]);
	expect(getPageNumbers(25, 25, 3)).toEqual([23, 24, 25]);

	expect(getPageNumbers(1, 3, 10)).toEqual([1, 2, 3]);
	expect(getPageNumbers(1, 20, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
	expect(getPageNumbers(12, 20, 10)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
	expect(getPageNumbers(20, 20, 10)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
	expect(getPageNumbers(7, 20, 5)).toEqual([5, 6, 7, 8, 9]);
	expect(getPageNumbers(7, 20, 1)).toEqual([7]);
});

const good: GridQuery = { page: 3, pageSize: 20, sort: { columnId: 'sum', direction: 'asc' } };

test.each([
	['пусто', null, defaults],
	['всё верно', good, good],
	['числа строкой', { page: '3', pageSize: '20' }, { ...defaults, page: 3, pageSize: 20 }],
	['не числа', { page: 'x', pageSize: {} }, defaults],
	['ноль и дробь', { page: 0, pageSize: 1.5 }, defaults],
	['сортировку сняли', { sort: null }, { ...defaults, sort: null }],
	['чужая колонка', { sort: { columnId: 'old', direction: 'asc' } }, defaults],
	['несортируемая колонка', { sort: { columnId: 'note', direction: 'asc' } }, defaults],
	['чужое направление', { sort: { columnId: 'sum', direction: 'up' } }, defaults],
	['не сортировка', { sort: 'sum' }, defaults]
])('GQ-13: настройки из адреса, %s', (_, saved, expected) => {
	expect(checkGridQuery(saved, defaults, columns)).toEqual(expected);
});

const byId: GridSort = { columnId: 'id', direction: 'asc' };
const bySum: GridSort = { columnId: 'sum', direction: 'desc' };

test.each([
	['не сказано', {}, [byId]],
	['всё верно', { groups: [bySum, byId] }, [bySum, byId]],
	['сняты', { groups: [] }, []],
	['чужая колонка и колонка без groupValue', { groups: [{ ...byId, columnId: 'old' }, bySum, { ...byId, columnId: 'note' }] }, [bySum]],
	['повтор', { groups: [bySum, { ...bySum, direction: 'asc' }] }, [bySum]],
	['мусор', { groups: [null, 'id', { columnId: 'id' }, bySum] }, [bySum]],
	['не список', { groups: 'id' }, [byId]]
])('GG-14: группы из адреса, %s', (_, saved, expected) => {
	expect(checkGridQuery(saved, { ...defaults, groups: [byId] }, columns).groups).toEqual(expected);
});
