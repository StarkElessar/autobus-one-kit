import type { TreeKey } from '../tree-view';

interface ParentNode {
	parentKey: TreeKey | null;
}

export interface GetAncestorKeysOptions {
	keys: readonly TreeKey[];
	nodesByKey: ReadonlyMap<TreeKey, ParentNode>;
}

/** Предки узлов от корня к родителю, без повторов. Пройденный путь второй раз не проходим. */
export function getAncestorKeys({
	keys,
	nodesByKey
}: GetAncestorKeysOptions): TreeKey[] {
	const ancestors: TreeKey[] = [];
	const visited = new Set<TreeKey>();

	for (const key of keys) {
		const path: TreeKey[] = [];
		let parentKey = nodesByKey.get(key)?.parentKey ?? null;

		while (parentKey !== null && !visited.has(parentKey)) {
			path.push(parentKey);
			parentKey = nodesByKey.get(parentKey)?.parentKey ?? null;
		}

		for (let index = path.length - 1; index >= 0; index--) {
			const ancestor = path[index] as TreeKey;

			visited.add(ancestor);
			ancestors.push(ancestor);
		}
	}

	return ancestors;
}
