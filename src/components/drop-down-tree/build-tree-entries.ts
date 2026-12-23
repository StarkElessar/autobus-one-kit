import type { ListEntry } from '#internal/list';

import type { TreeKey } from '../tree-view';

export interface BuildTreeEntriesOptions<T> {
	data: readonly T[];
	getKey: (node: T) => TreeKey;
	getChildren?: ((node: T) => readonly T[] | null | undefined) | undefined;
	hasChildren?: ((node: T) => boolean) | undefined;
	getText: (node: T) => string;
	expandedKeys: ReadonlySet<TreeKey>;
}

/** Видимые строки дерева в порядке обхода сверху вниз. Свой стек, чтобы выдержать глубокое дерево. */
export function buildTreeEntries<T>({
	data,
	getKey,
	getChildren,
	hasChildren,
	getText,
	expandedKeys
}: BuildTreeEntriesOptions<T>): ListEntry<T>[] {
	const entries: ListEntry<T>[] = [];
	const stack: Array<{ node: T; level: number; siblingIndex: number; siblingCount: number }> = [];
	const rootCount = data.length;

	for (let index = rootCount - 1; index >= 0; index--) {
		stack.push({ node: data[index] as T, level: 0, siblingIndex: index, siblingCount: rootCount });
	}

	for (let item = stack.pop(); item; item = stack.pop()) {
		const key = getKey(item.node);
		const children = getChildren?.(item.node);
		const hasLoadedChildren = children !== undefined && children !== null && children.length > 0;
		const isMissing = !hasLoadedChildren && (hasChildren?.(item.node) ?? false);
		const nodeHasChildren = hasLoadedChildren || isMissing;
		const expanded = nodeHasChildren && expandedKeys.has(key);

		entries.push({
			id: key,
			text: getText(item.node),
			item: item.node,
			tree: {
				level: item.level,
				hasChildren: nodeHasChildren,
				expanded,
				siblingIndex: item.siblingIndex,
				siblingCount: item.siblingCount,
				...(isMissing ? { isMissing: true } : {})
			}
		});

		if (!expanded || !hasLoadedChildren) {
			continue;
		}

		const siblingCount = children.length;

		for (let index = siblingCount - 1; index >= 0; index--) {
			stack.push({
				node: children[index] as T,
				level: item.level + 1,
				siblingIndex: index,
				siblingCount
			});
		}
	}

	return entries;
}
