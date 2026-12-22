import type { TreeKey } from './tree-types';

export interface TreeFlatRow<T> {
	node: T;
	key: TreeKey;
	keyText: string;
	level: number;
	hasChildren: boolean;
	expanded: boolean;
	parentKey: TreeKey | null;
	siblingIndex: number;
	siblingCount: number;
}

export interface TreeFlatResult<T> {
	rows: readonly TreeFlatRow<T>[];
	rowByKey: ReadonlyMap<TreeKey, TreeFlatRow<T>>;
	rowByTextKey: ReadonlyMap<string, TreeFlatRow<T>>;
	indexByKey: ReadonlyMap<TreeKey, number>;
}

/** Плоский список видимых узлов в порядке обхода сверху вниз. */
export function flattenTree<T>(
	data: readonly T[],
	getKey: (node: T) => TreeKey,
	getChildren: ((node: T) => readonly T[] | null | undefined) | undefined,
	expandedKeys: ReadonlySet<TreeKey>
): TreeFlatResult<T> {
	const rows: TreeFlatRow<T>[] = [];
	const rowByKey = new Map<TreeKey, TreeFlatRow<T>>();
	const rowByTextKey = new Map<string, TreeFlatRow<T>>();
	const indexByKey = new Map<TreeKey, number>();

	const walk = (nodes: readonly T[], level: number, parentKey: TreeKey | null) => {
		const siblingCount = nodes.length;

		nodes.forEach((node, siblingIndex) => {
			const key = getKey(node);
			const children = getChildren?.(node);
			const hasChildren = children !== undefined && children !== null && children.length > 0;
			const expanded = hasChildren && expandedKeys.has(key);
			const keyText = String(key);
			const row: TreeFlatRow<T> = {
				node,
				key,
				keyText,
				level,
				hasChildren,
				expanded,
				parentKey,
				siblingIndex,
				siblingCount
			};

			indexByKey.set(key, rows.length);
			rows.push(row);
			rowByKey.set(key, row);
			rowByTextKey.set(keyText, row);

			if (expanded) {
				walk(children, level + 1, key);
			}
		});
	};

	walk(data, 0, null);

	return { rows, rowByKey, rowByTextKey, indexByKey };
}
