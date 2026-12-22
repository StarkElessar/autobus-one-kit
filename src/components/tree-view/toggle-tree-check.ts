import { getTreePath } from './get-tree-path';
import { getTreeCheckState } from './tree-check-state';
import type { TreeKey } from './tree-types';

export interface ToggledTreeCheck {
	checkedKeys: TreeKey[];
	indeterminateKeys: TreeKey[];
}

/** Новые отметки после клика по флажку узла. */
export function toggleTreeCheck<T>(
	data: readonly T[],
	getKey: (node: T) => TreeKey,
	getChildren: ((node: T) => readonly T[] | null | undefined) | undefined,
	checkedKeys: readonly TreeKey[],
	checkChildren: boolean,
	key: TreeKey
): ToggledTreeCheck {
	if (!checkChildren) {
		const next = checkedKeys.includes(key)
			? checkedKeys.filter((candidate) => candidate !== key)
			: [...checkedKeys, key];

		return { checkedKeys: next, indeterminateKeys: [] };
	}

	const current = getTreeCheckState(data, getKey, getChildren, checkedKeys, checkChildren);
	const mark = current.stateByKey.get(key);

	if (!mark) {
		return { checkedKeys: [...current.checkedKeys], indeterminateKeys: [...current.indeterminateKeys] };
	}

	const findNode = (nodes: readonly T[]): T | null => {
		for (const node of nodes) {
			if (getKey(node) === key) {
				return node;
			}

			const children = getChildren?.(node);

			if (children && children.length > 0) {
				const found = findNode(children);

				if (found !== null) {
					return found;
				}
			}
		}

		return null;
	};

	const collectSubtree = (node: T): TreeKey[] => {
		const nodeKey = getKey(node);
		const children = getChildren?.(node);

		if (!children || children.length === 0) {
			return [nodeKey];
		}

		return [nodeKey, ...children.flatMap(collectSubtree)];
	};

	const node = findNode(data);
	const nextSet = new Set(current.checkedKeys);

	if (node === null) {
		return { checkedKeys: [...current.checkedKeys], indeterminateKeys: [...current.indeterminateKeys] };
	}

	if (mark.checked) {
		for (const subtreeKey of collectSubtree(node)) {
			nextSet.delete(subtreeKey);
		}

		// Отмеченный родитель в наборе снова отметил бы потомков, поэтому его убираем
		for (const ancestorKey of getTreePath(data, key, getKey, getChildren ?? (() => undefined))) {
			nextSet.delete(ancestorKey);
		}
	}
	else {
		nextSet.add(key);
	}

	const next = getTreeCheckState(data, getKey, getChildren, [...nextSet], checkChildren);

	return { checkedKeys: next.checkedKeys, indeterminateKeys: next.indeterminateKeys };
}
