import type { TreeKey } from './tree-types';

export interface TreeCheckMark {
	checked: boolean;
	indeterminate: boolean;
}

export interface TreeCheckState {
	checkedKeys: TreeKey[];
	indeterminateKeys: TreeKey[];
	stateByKey: ReadonlyMap<TreeKey, TreeCheckMark>;
}

const checkedMark: TreeCheckMark = { checked: true, indeterminate: false };
const mixedMark: TreeCheckMark = { checked: false, indeterminate: true };
const uncheckedMark: TreeCheckMark = { checked: false, indeterminate: false };

/** Состояние флажков всех узлов дерева: считается один раз на смену данных или отметок. */
export function getTreeCheckState<T>(
	data: readonly T[],
	getKey: (node: T) => TreeKey,
	getChildren: ((node: T) => readonly T[] | null | undefined) | undefined,
	checkedKeys: readonly TreeKey[],
	checkChildren: boolean
): TreeCheckState {
	const stateByKey = new Map<TreeKey, TreeCheckMark>();

	if (!checkChildren) {
		const checked = new Set(checkedKeys);
		const walk = (nodes: readonly T[]) => {
			for (const node of nodes) {
				const key = getKey(node);

				stateByKey.set(key, checked.has(key) ? checkedMark : uncheckedMark);

				const children = getChildren?.(node);

				if (children && children.length > 0) {
					walk(children);
				}
			}
		};

		walk(data);

		return { checkedKeys: [...checkedKeys], indeterminateKeys: [], stateByKey };
	}

	const explicit = new Set(checkedKeys);
	const checked: TreeKey[] = [];
	const indeterminate: TreeKey[] = [];

	const walk = (nodes: readonly T[], forced: boolean): { all: boolean; any: boolean } => {
		let all = nodes.length > 0;
		let any = false;

		for (const node of nodes) {
			const key = getKey(node);
			const children = getChildren?.(node);
			const hasChildren = children !== undefined && children !== null && children.length > 0;
			let checkedNode = false;
			let mixedNode = false;

			if (forced || explicit.has(key)) {
				checkedNode = true;
				stateByKey.set(key, checkedMark);
				checked.push(key);

				if (hasChildren) {
					walk(children, true);
				}
			}
			else if (hasChildren) {
				const subtree = walk(children, false);

				if (subtree.all) {
					checkedNode = true;
					stateByKey.set(key, checkedMark);
					checked.push(key);
				}
				else if (subtree.any) {
					mixedNode = true;
					stateByKey.set(key, mixedMark);
					indeterminate.push(key);
				}
				else {
					stateByKey.set(key, uncheckedMark);
				}
			}
			else {
				stateByKey.set(key, uncheckedMark);
			}

			if (checkedNode || mixedNode) {
				any = true;
			}

			if (!checkedNode) {
				all = false;
			}
		}

		return { all, any };
	};

	walk(data, false);

	// Ключи пропавших узлов не теряем: если узел вернётся, отметка останется
	const kept = new Set(checked);

	for (const key of checkedKeys) {
		if (!stateByKey.has(key) && !kept.has(key)) {
			kept.add(key);
			checked.push(key);
		}
	}

	return { checkedKeys: checked, indeterminateKeys: indeterminate, stateByKey };
}
