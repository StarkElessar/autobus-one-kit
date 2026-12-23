import type { GridSort } from '../grid/query/query';
import type { TreeKey } from '../tree-view/tree-types';

import { compareSortValues } from './compare-sort-values';

export interface TreeLayoutRow<T> {
	row: T;
	key: TreeKey;
	parentKey: TreeKey | null;
	/** 0 у корня. */
	level: number;
	hasChildren: boolean;
	isMissing: boolean;
	expanded: boolean;
}

export interface TreeLayout<T> {
	/** Видимые строки в порядке дерева. */
	rows: readonly TreeLayoutRow<T>[];
	/** Видимые строки по ключу. */
	byKey: ReadonlyMap<TreeKey, TreeLayoutRow<T>>;
	/** Видимые строки по текстовому ключу: так его отдаёт разметка. */
	byTextKey: ReadonlyMap<string, TreeLayoutRow<T>>;
	/** Дети каждого родителя, уже с сортировкой соседей. */
	childrenByKey: ReadonlyMap<TreeKey, readonly T[]>;
	/** Корни в порядке с сортировкой соседей. */
	roots: readonly T[];
	/** Родитель каждой строки; у корней и строк из петли `null`. */
	parentByKey: ReadonlyMap<TreeKey, TreeKey | null>;
}

export interface TreeLayoutOptions<T> {
	rows: readonly T[];
	getRowKey: (row: T) => TreeKey;
	getParentKey: (row: T) => TreeKey | null | undefined;
	expandedKeys: readonly TreeKey[];
	hasChildren?: ((row: T) => boolean) | undefined;
	sort?: GridSort | null | undefined;
	getSortValue?: ((row: T, columnId: string) => unknown) | undefined;
	locale: string;
}

interface StackItem<T> {
	row: T;
	key: TreeKey;
	parentKey: TreeKey | null;
	level: number;
	visible: boolean;
}

/** Раскладывает плоский список в дерево: дети по родителю, уровни, петли в корне, видимый порядок и сортировка соседей. */
export function buildTreeLayout<T>({
	rows,
	getRowKey,
	getParentKey,
	expandedKeys,
	hasChildren,
	sort,
	getSortValue,
	locale
}: TreeLayoutOptions<T>): TreeLayout<T> {
	const entries = rows.map((row, index) => ({ row, key: getRowKey(row), index }));
	const byKey = new Map<TreeKey, { row: T; key: TreeKey; index: number }>();
	const keyByRow = new Map<T, TreeKey>();
	const indexByKey = new Map<TreeKey, number>();

	for (const entry of entries) {
		byKey.set(entry.key, entry);
		keyByRow.set(entry.row, entry.key);
		indexByKey.set(entry.key, entry.index);
	}

	const rawParent = (row: T): TreeKey | null => {
		const parent = getParentKey(row);

		return parent === null || parent === undefined ? null : parent;
	};

	// каждый узел, который по цепочке родителей вернулся к себе, становится корнем
	const visited = new Set<TreeKey>();
	const cyclic = new Set<TreeKey>();

	for (const entry of entries) {
		if (visited.has(entry.key)) {
			continue;
		}

		const path: TreeKey[] = [];
		const positions = new Map<TreeKey, number>();
		let current: TreeKey | null = entry.key;

		while (current !== null && byKey.has(current) && !visited.has(current)) {
			const seenAt = positions.get(current);

			if (seenAt !== undefined) {
				for (let index = seenAt; index < path.length; index++) {
					const item = path[index];

					if (item !== undefined) {
						cyclic.add(item);
					}
				}

				break;
			}

			positions.set(current, path.length);
			path.push(current);

			const node = byKey.get(current);

			if (node === undefined) {
				break;
			}

			const parent = rawParent(node.row);

			current = parent !== null && byKey.has(parent) ? parent : null;
		}

		for (const item of path) {
			visited.add(item);
		}
	}

	const parentByKey = new Map<TreeKey, TreeKey | null>();
	const childrenByKey = new Map<TreeKey, T[]>();
	const roots: T[] = [];

	for (const { key, row } of byKey.values()) {
		const raw = rawParent(row);

		parentByKey.set(key, cyclic.has(key) || raw === null || !byKey.has(raw) ? null : raw);
	}

	// ключ повторился: у него несколько родителей, и петлю может замкнуть любая из строк
	const extraParents = new Map<TreeKey, TreeKey[]>();

	const isInside = (key: TreeKey, ancestor: TreeKey) => {
		const queue = new Set([key]);

		for (const item of queue) {
			if (item === ancestor) {
				return true;
			}

			for (const parent of [parentByKey.get(item), ...extraParents.get(item) ?? []]) {
				if (parent !== null && parent !== undefined) {
					queue.add(parent);
				}
			}
		}

		return false;
	};

	const getRepeatParent = ({ key, row }: { key: TreeKey; row: T }) => {
		const parent = rawParent(row);

		if (parent === null || !byKey.has(parent) || isInside(parent, key)) {
			return null;
		}

		extraParents.set(key, [...extraParents.get(key) ?? [], parent]);

		return parent;
	};

	for (const entry of entries) {
		const parent = byKey.get(entry.key) === entry ? parentByKey.get(entry.key) ?? null : getRepeatParent(entry);

		if (parent === null) {
			roots.push(entry.row);
			continue;
		}

		const children = childrenByKey.get(parent);

		if (children) {
			children.push(entry.row);
		}
		else {
			childrenByKey.set(parent, [entry.row]);
		}
	}

	const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
	const sortValues = new Map<TreeKey, unknown>();

	if (sort && getSortValue) {
		for (const entry of entries) {
			sortValues.set(entry.key, getSortValue(entry.row, sort.columnId));
		}
	}

	const sortRows = (list: readonly T[]): T[] => {
		if (!sort || !getSortValue) {
			return [...list];
		}

		return [...list].sort((left, right) => {
			const leftKey = keyByRow.get(left);
			const rightKey = keyByRow.get(right);
			const result = compareSortValues(sortValues.get(leftKey ?? ''), sortValues.get(rightKey ?? ''), sort.direction, collator);

			if (result !== 0) {
				return result;
			}

			return (indexByKey.get(leftKey ?? '') ?? 0) - (indexByKey.get(rightKey ?? '') ?? 0);
		});
	};

	const sortedRoots = sortRows(roots);

	for (const [parentKey, children] of childrenByKey) {
		childrenByKey.set(parentKey, sortRows(children));
	}

	const expandedSet = new Set(expandedKeys);
	const visibleRows: TreeLayoutRow<T>[] = [];
	const visibleByKey = new Map<TreeKey, TreeLayoutRow<T>>();
	const visibleByTextKey = new Map<string, TreeLayoutRow<T>>();
	const stack: StackItem<T>[] = [];

	for (let index = sortedRoots.length - 1; index >= 0; index--) {
		const row = sortedRoots[index];

		if (row === undefined) {
			continue;
		}

		const key = keyByRow.get(row) ?? getRowKey(row);

		stack.push({ row, key, parentKey: null, level: 0, visible: true });
	}

	while (stack.length > 0) {
		const item = stack.pop();

		if (item === undefined) {
			break;
		}

		const children = childrenByKey.get(item.key) ?? [];
		const isMissing = children.length === 0 && (hasChildren?.(item.row) ?? false);
		const nodeHasChildren = children.length > 0 || isMissing;
		const expanded = nodeHasChildren && expandedSet.has(item.key);
		const node: TreeLayoutRow<T> = {
			row: item.row,
			key: item.key,
			parentKey: item.parentKey,
			level: item.level,
			hasChildren: nodeHasChildren,
			isMissing,
			expanded
		};

		if (item.visible) {
			visibleRows.push(node);
			visibleByKey.set(item.key, node);
			visibleByTextKey.set(String(item.key), node);
		}

		const childrenVisible = item.visible && expanded;

		for (let index = children.length - 1; index >= 0; index--) {
			const child = children[index];

			if (child === undefined) {
				continue;
			}

			const childKey = keyByRow.get(child) ?? getRowKey(child);

			stack.push({
				row: child,
				key: childKey,
				parentKey: item.key,
				level: item.level + 1,
				visible: childrenVisible
			});
		}
	}

	return {
		rows: visibleRows,
		byKey: visibleByKey,
		byTextKey: visibleByTextKey,
		childrenByKey,
		roots: sortedRoots,
		parentByKey
	};
}
