import { expect, test } from 'vitest';

import type { TreeRowInfo } from '#internal/tree-row-info';

import { findTreeEntries } from './find-tree-entries';

interface Node {
	id: number;
	name: string;
	children?: Node[];
}

const getKey = (node: Node) => node.id;
const getChildren = (node: Node) => node.children;
const getText = (node: Node) => node.name;

const tree: Node[] = [
	{
		id: 1,
		name: 'Северный край',
		children: [
			{
				id: 11,
				name: 'Северная Сосновка',
				children: [
					{
						id: 111,
						name: 'Северный квартал',
						children: [{ id: 1111, name: 'Дальний проезд' }]
					},
					{ id: 112, name: 'Нижние дома' }
				]
			},
			{ id: 12, name: 'Берёзовка' }
		]
	},
	{
		id: 2,
		name: 'Южный край',
		children: [{ id: 21, name: 'Луговое' }]
	},
	{ id: 3, name: 'Прочее' }
];

const info = (entry: { tree?: TreeRowInfo | undefined } | undefined) => entry?.tree;

test('DR-8: находит узлы и их предков, предки раскрыты, видны только ветки с найденным', () => {
	const entries = findTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		query: 'КВАРТАЛ'
	});

	expect(entries.map(({ id }) => id)).toEqual([1, 11, 111]);
	expect(info(entries[0])).toMatchObject({
		level: 0,
		hasChildren: true,
		expanded: true,
		isMatch: false
	});
	expect(info(entries[1])).toMatchObject({
		level: 1,
		hasChildren: true,
		expanded: true,
		isMatch: false
	});
	expect(info(entries[2])).toMatchObject({
		level: 2,
		hasChildren: true,
		expanded: false,
		isMatch: true
	});
});

test('DR-8: найденный узел с детьми без найденных потомков свёрнут, раскрывшись показывает всех детей', () => {
	const initially = findTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		query: 'соснов'
	});

	expect(initially.map(({ id }) => id)).toEqual([1, 11]);
	expect(info(initially[1])).toEqual({
		level: 1,
		hasChildren: true,
		expanded: false,
		siblingIndex: 0,
		siblingCount: 2,
		isMatch: true
	});

	const expanded = findTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		query: 'соснов',
		expandedOverrides: new Map([[11, true]])
	});

	expect(expanded.map(({ id }) => id)).toEqual([1, 11, 111, 112]);
	expect(info(expanded[1])?.expanded).toBe(true);
	expect(info(expanded[2])?.isMatch).toBe(false);
	expect(info(expanded[2])?.expanded).toBe(false);

	const deeper = findTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		query: 'соснов',
		expandedOverrides: new Map([[11, true], [111, true]])
	});

	expect(deeper.map(({ id }) => id)).toEqual([1, 11, 111, 1111, 112]);
	expect(info(deeper[2])?.expanded).toBe(true);
	expect(info(deeper[3])?.level).toBe(3);
});

test('DR-8: поиск не зависит от регистра и «ё», найденный родитель тоже остаётся виден', () => {
	const result = findTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		query: 'берез'
	});

	expect(result.map(({ id }) => id)).toEqual([1, 12]);
	expect(info(result[1])?.isMatch).toBe(true);
});

test('DR-8: предка с найденными потомками можно свернуть', () => {
	const result = findTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		query: 'квартал',
		expandedOverrides: new Map([[1, false]])
	});

	expect(result.map(({ id }) => id)).toEqual([1]);
	expect(info(result[0])?.expanded).toBe(false);
});

test('DR-8: ничего не нашлось, строк нет', () => {
	expect(findTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		query: 'нет такого места'
	})).toEqual([]);
});

test('DR-8: дерево глубиной 20 000 уровней ищется без переполнения стека', () => {
	const root: Node = { id: 0, name: 'Узел 0' };
	let current = root;

	for (let id = 1; id < 20000; id++) {
		const child: Node = {
			id,
			name: id === 19999 ? 'Найденный лист' : `Узел ${String(id)}`
		};

		current.children = [child];
		current = child;
	}

	const entries = findTreeEntries({
		data: [root],
		getKey,
		getChildren,
		getText,
		query: 'найденный'
	});

	expect(entries).toHaveLength(20000);
	expect(entries[0]?.id).toBe(0);
	expect(entries[0]?.tree?.expanded).toBe(true);
	expect(entries[0]?.tree?.isMatch).toBe(false);
	expect(entries[19999]?.id).toBe(19999);
	expect(entries[19999]?.tree?.level).toBe(19999);
	expect(entries[19999]?.tree?.isMatch).toBe(true);
});
