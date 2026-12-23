import type { TreeKey } from '../tree-view';

interface ParentNode {
	parentKey: TreeKey | null;
}

export interface GetTopCheckedKeysOptions {
	checkedKeys: readonly TreeKey[];
	stateByKey: ReadonlyMap<TreeKey, { checked: boolean }>;
	nodesByKey: ReadonlyMap<TreeKey, ParentNode>;
}

/** Верхние полностью отмеченные узлы: отмеченный предок заменяет своих отмеченных потомков. */
export function getTopCheckedKeys({
	checkedKeys,
	stateByKey,
	nodesByKey
}: GetTopCheckedKeysOptions): TreeKey[] {
	const topByKey = new Map<TreeKey, TreeKey>();
	const result: TreeKey[] = [];
	const seen = new Set<TreeKey>();

	const getTop = (key: TreeKey): TreeKey => {
		const path: TreeKey[] = [];
		let current = key;
		let top = topByKey.get(current);

		while (top === undefined) {
			path.push(current);

			const parentKey = nodesByKey.get(current)?.parentKey ?? null;

			if (parentKey === null || !stateByKey.get(parentKey)?.checked) {
				top = current;
				break;
			}

			current = parentKey;
			top = topByKey.get(current);
		}

		for (const nodeKey of path) {
			topByKey.set(nodeKey, top);
		}

		return top;
	};

	for (const key of checkedKeys) {
		const top = topByKey.get(key) ?? getTop(key);

		if (!seen.has(top)) {
			seen.add(top);
			result.push(top);
		}
	}

	return result;
}
