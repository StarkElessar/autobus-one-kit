import type { TreeKey } from './tree-types';

/** Узел по ключу во всём дереве, даже в свёрнутых ветках. */
export function findTreeNode<T>(
	data: readonly T[],
	key: TreeKey,
	getKey: (node: T) => TreeKey,
	getChildren: ((node: T) => readonly T[] | null | undefined) | undefined
): T | null {
	for (const node of data) {
		if (getKey(node) === key) {
			return node;
		}

		const children = getChildren?.(node);

		if (children && children.length > 0) {
			const found = findTreeNode(children, key, getKey, getChildren);

			if (found !== null) {
				return found;
			}
		}
	}

	return null;
}
