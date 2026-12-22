import type { TreeKey } from './tree-types';

/** Ключи предков узла от корня к родителю, без самого узла. */
export function getTreePath<T>(
	data: readonly T[],
	key: TreeKey,
	getKey: (node: T) => TreeKey,
	getChildren: (node: T) => readonly T[] | null | undefined
): TreeKey[] {
	const search = (nodes: readonly T[], trail: readonly TreeKey[]): TreeKey[] | null => {
		for (const node of nodes) {
			const nodeKey = getKey(node);

			if (nodeKey === key) {
				return [...trail];
			}

			const children = getChildren(node);

			if (children && children.length > 0) {
				const found = search(children, [...trail, nodeKey]);

				if (found) {
					return found;
				}
			}
		}

		return null;
	};

	return search(data, []) ?? [];
}
