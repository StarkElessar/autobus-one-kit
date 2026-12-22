import { expect, test } from 'vitest';

import { getTreeExpandActions } from './tree-expand-actions';

interface Node {
	key: number;
	children?: Node[];
}

const getKey = ({ key }: Node) => key;
const getChildren = ({ children }: Node) => children;

const data: Node[] = [
	{ key: 1, children: [{ key: 11, children: [{ key: 111 }] }, { key: 12, children: [{ key: 121 }] }] },
	{ key: 2, children: [{ key: 21 }] }
];

test('TV-19: «Свернуть уровень» берёт самый глубокий уровень из видимых', () => {
	const getCollapsed = (expandedKeys: readonly number[]) =>
		getTreeExpandActions(data, getKey, getChildren, expandedKeys).collapseLevel;

	expect(getCollapsed([1, 11, 12])).toEqual([1]);
	// 11 раскрыта внутри свёрнутой 1: на экране раскрыта только 2
	expect(getCollapsed([11, 2])).toEqual([11]);
	expect(getCollapsed([11])).toBeNull();
});

test('TV-19: очень глубокое дерево не переполняет стек', () => {
	let root: Node = { key: 0 };

	for (let key = 1; key < 20_000; key++) {
		root = { key, children: [root] };
	}

	expect(getTreeExpandActions([root], getKey, getChildren, []).expandAll).toHaveLength(19_999);
});
