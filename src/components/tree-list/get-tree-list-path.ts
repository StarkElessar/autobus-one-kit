import type { TreeKey } from '../tree-view/tree-types';

/** Ключи предков строки от корня к родителю, без самой строки. Петля в родителях не зацикливает. */
export function getTreeListPath<T, K extends TreeKey = TreeKey>(
	rows: readonly T[],
	key: K,
	getRowKey: (row: T) => K,
	getParentKey: (row: T) => K | null | undefined
): K[] {
	const byKey = new Map<K, T>();

	for (const row of rows) {
		byKey.set(getRowKey(row), row);
	}

	const current = byKey.get(key);

	if (current === undefined) {
		return [];
	}

	// цепочка от строки вверх; строки петли стоят в корне, как в раскладке дерева
	const chain: K[] = [key];
	let parentKey = getParentKey(current);

	while (parentKey !== null && parentKey !== undefined && byKey.has(parentKey)) {
		const seenAt = chain.indexOf(parentKey);

		if (seenAt >= 0) {
			chain.length = seenAt + 1;
			break;
		}

		chain.push(parentKey);

		const parent = byKey.get(parentKey);

		parentKey = parent === undefined ? undefined : getParentKey(parent);
	}

	const path = chain.slice(1).reverse();

	return path;
}
