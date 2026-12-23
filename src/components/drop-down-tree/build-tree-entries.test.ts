import { expect, test } from 'vitest';

import { buildTreeEntries } from './build-tree-entries';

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
		name: 'Северный округ',
		children: [
			{
				id: 11,
				name: 'Сосновка',
				children: [
					{ id: 111, name: 'Верхний квартал' },
					{ id: 112, name: 'Нижний квартал' }
				]
			},
			{ id: 12, name: 'Берёзовка' }
		]
	},
	{ id: 2, name: 'Южный округ' },
	{ id: 3, name: 'Прочее' }
];

test('DR-1: видны корни и дети раскрытых узлов, с уровнем и местом среди соседей', () => {
	const entries = buildTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		expandedKeys: new Set([1])
	});

	expect(entries.map(({ id }) => id)).toEqual([1, 11, 12, 2, 3]);
	expect(entries.map(({ text }) => text)).toEqual([
		'Северный округ',
		'Сосновка',
		'Берёзовка',
		'Южный округ',
		'Прочее'
	]);
	expect(entries[0]?.tree).toEqual({
		level: 0,
		hasChildren: true,
		expanded: true,
		siblingIndex: 0,
		siblingCount: 3
	});
	expect(entries[1]?.tree).toEqual({
		level: 1,
		hasChildren: true,
		expanded: false,
		siblingIndex: 0,
		siblingCount: 2
	});
	expect(entries[2]?.tree).toEqual({
		level: 1,
		hasChildren: false,
		expanded: false,
		siblingIndex: 1,
		siblingCount: 2
	});
	expect(entries[4]?.tree).toEqual({
		level: 0,
		hasChildren: false,
		expanded: false,
		siblingIndex: 2,
		siblingCount: 3
	});
	expect(entries[0]?.item).toBe(tree[0]);
});

test('DR-1: раскрытый потомок показывает своих детей на следующем уровне', () => {
	const entries = buildTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		expandedKeys: new Set([1, 11])
	});

	expect(entries.map(({ id }) => id)).toEqual([1, 11, 111, 112, 12, 2, 3]);
	expect(entries[2]?.tree).toEqual({
		level: 2,
		hasChildren: false,
		expanded: false,
		siblingIndex: 0,
		siblingCount: 2
	});
	expect(entries[3]?.tree).toEqual({
		level: 2,
		hasChildren: false,
		expanded: false,
		siblingIndex: 1,
		siblingCount: 2
	});
});

test('DR-1: раскрытие узла внутри свёрнутой ветки не показывает его, пока ветку не раскроют', () => {
	const collapsed = buildTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		expandedKeys: new Set([11])
	});

	expect(collapsed.map(({ id }) => id)).toEqual([1, 2, 3]);

	const expanded = buildTreeEntries({
		data: tree,
		getKey,
		getChildren,
		getText,
		expandedKeys: new Set([1, 11])
	});

	expect(expanded.map(({ id }) => id)).toEqual([1, 11, 111, 112, 12, 2, 3]);
});

test('DR-1: дерево глубиной 20 000 уровней строится без переполнения стека', () => {
	const root: Node = { id: 0, name: 'Узел 0' };
	let current = root;

	for (let id = 1; id < 20000; id++) {
		const child: Node = { id, name: `Узел ${String(id)}` };

		current.children = [child];
		current = child;
	}

	const expandedKeys = new Set(Array.from({ length: 20000 }, (_, id) => id));
	const entries = buildTreeEntries({
		data: [root],
		getKey,
		getChildren,
		getText,
		expandedKeys
	});

	expect(entries).toHaveLength(20000);
	expect(entries[0]?.id).toBe(0);
	expect(entries[19999]?.id).toBe(19999);
	expect(entries[19999]?.tree?.level).toBe(19999);
	expect(entries[19999]?.tree?.hasChildren).toBe(false);
});
