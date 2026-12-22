import { expect, test } from 'vitest';

import { buildTreeLayout } from './build-tree-layout';

interface Item {
	id: number;
	parentId: number | null;
}

const getLevels = (rows: readonly Item[]) => buildTreeLayout({
	rows,
	getRowKey: ({ id }) => id,
	getParentKey: ({ parentId }) => parentId,
	expandedKeys: rows.map(({ id }) => id),
	locale: 'ru'
}).rows.map(({ key, level }) => [key, level]);

test('TL-1: повтор ключа, который замыкает петлю, не подвешивает дерево', () => {
	expect(getLevels([
		{ id: 5, parentId: 2 },
		{ id: 5, parentId: null },
		{ id: 2, parentId: 5 }
	])).toEqual([[5, 0], [2, 1], [5, 0], [2, 1]]);
});

test('TL-1: два повтора, которые замыкают петлю вместе, не подвешивают дерево', () => {
	const levels = getLevels([
		{ id: 1, parentId: 2 },
		{ id: 1, parentId: null },
		{ id: 2, parentId: 1 },
		{ id: 2, parentId: null }
	]);

	expect(levels.length).toBeLessThan(10);
	expect(new Set(levels.map(([key]) => key))).toEqual(new Set([1, 2]));
});

test('TL-1: повтор ключа без петли остаётся под своим родителем', () => {
	expect(getLevels([
		{ id: 1, parentId: null },
		{ id: 2, parentId: null },
		{ id: 3, parentId: 1 },
		{ id: 3, parentId: 2 }
	])).toEqual([[1, 0], [3, 1], [2, 0], [3, 1]]);
});
