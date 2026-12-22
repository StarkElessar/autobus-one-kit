import { expect, test } from 'vitest';

import { getTreeListPath } from '.';

interface PathRow {
	id: number;
	parentId: number | null;
}

const rows: PathRow[] = [
	{ id: 1, parentId: null },
	{ id: 2, parentId: null },
	{ id: 11, parentId: 1 },
	{ id: 3, parentId: null },
	{ id: 12, parentId: 1 },
	{ id: 111, parentId: 11 },
	{ id: 112, parentId: 11 },
	{ id: 31, parentId: 3 },
	{ id: 99, parentId: 777 }
];

const getRowKey = (row: PathRow) => row.id;
const getParentKey = (row: PathRow) => row.parentId;

test('TL-6: путь до строки это ключи предков от корня к родителю', () => {
	expect(getTreeListPath(rows, 112, getRowKey, getParentKey)).toEqual([1, 11]);
});

test('TL-6: корневая, отсутствующая строка и строка с родителем не из rows дают пустой путь', () => {
	expect(getTreeListPath(rows, 2, getRowKey, getParentKey)).toEqual([]);
	expect(getTreeListPath(rows, 999, getRowKey, getParentKey)).toEqual([]);
	expect(getTreeListPath(rows, 99, getRowKey, getParentKey)).toEqual([]);
});

test('TL-6: петля в родителях не зацикливает и не повторяет ключи', () => {
	const cycle: PathRow[] = [
		{ id: 5, parentId: 6 },
		{ id: 6, parentId: 5 }
	];

	for (const key of [5, 6]) {
		const path = getTreeListPath(cycle, key, getRowKey, getParentKey);

		expect(Array.isArray(path)).toBe(true);
		expect(path.length).toBeLessThanOrEqual(cycle.length);
		expect(new Set(path).size).toBe(path.length);
		expect(path.every((item: number) => item === 5 || item === 6)).toBe(true);
	}
});

test('TL-6: строки петли стоят в корне, путь к ним пустой, а к их детям только до петли', () => {
	const rows: PathRow[] = [
		{ id: 5, parentId: 6 },
		{ id: 6, parentId: 5 },
		{ id: 7, parentId: 5 }
	];

	expect(getTreeListPath(rows, 5, getRowKey, getParentKey)).toEqual([]);
	expect(getTreeListPath(rows, 6, getRowKey, getParentKey)).toEqual([]);
	expect(getTreeListPath(rows, 7, getRowKey, getParentKey)).toEqual([5]);
});
