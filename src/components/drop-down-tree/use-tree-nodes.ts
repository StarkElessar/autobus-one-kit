import { useMemo } from 'react';

import type { TreeKey } from '../tree-view';

export interface TreeNodeInfo<T> {
	node: T;
	level: number;
	parentKey: TreeKey | null;
	hasChildren: boolean;
	childKeys: TreeKey[];
}

export interface TreeNodes<T> {
	allNodes: T[];
	nodesByKey: ReadonlyMap<TreeKey, TreeNodeInfo<T>>;
	isPartial: boolean;
}

export interface UseTreeNodesOptions<T> {
	data: readonly T[];
	getKey: (node: T) => TreeKey;
	getChildren?: ((node: T) => readonly T[] | null | undefined) | undefined;
	hasChildren?: ((node: T) => boolean) | undefined;
}

/** Узлы дерева по ключу и в порядке обхода сверху вниз. Свой стек, чтобы выдержать глубокое дерево. */
export function useTreeNodes<T>({
	data,
	getKey,
	getChildren,
	hasChildren
}: UseTreeNodesOptions<T>): TreeNodes<T> {
	return useMemo(
		() => {
			const allNodes: T[] = [];
			const nodesByKey = new Map<TreeKey, TreeNodeInfo<T>>();
			const stack: Array<{ node: T; level: number; parentKey: TreeKey | null }> = [];
			const rootCount = data.length;
			let isPartial = false;

			for (let index = rootCount - 1; index >= 0; index--) {
				stack.push({ node: data[index] as T, level: 0, parentKey: null });
			}

			for (let item = stack.pop(); item; item = stack.pop()) {
				const key = getKey(item.node);
				const children = getChildren?.(item.node);
				const hasLoadedChildren = children !== undefined && children !== null && children.length > 0;
				const isMissing = !hasLoadedChildren && (hasChildren?.(item.node) ?? false);
				const nodeHasChildren = hasLoadedChildren || isMissing;
				const childKeys: TreeKey[] = [];

				if (hasLoadedChildren) {
					for (const child of children) {
						childKeys.push(getKey(child));
					}
				}

				if (isMissing) {
					isPartial = true;
				}

				allNodes.push(item.node);
				nodesByKey.set(key, {
					node: item.node,
					level: item.level,
					parentKey: item.parentKey,
					hasChildren: nodeHasChildren,
					childKeys
				});

				if (!hasLoadedChildren) {
					continue;
				}

				for (let index = children.length - 1; index >= 0; index--) {
					stack.push({ node: children[index] as T, level: item.level + 1, parentKey: key });
				}
			}

			return { allNodes, nodesByKey, isPartial };
		},
		[data, getKey, getChildren, hasChildren]
	);
}
