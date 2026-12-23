import { type ListEntry, simplifyText } from '#internal/list';

import type { TreeKey } from '../tree-view';

export interface FindTreeEntriesOptions<T> {
	data: readonly T[];
	getKey: (node: T) => TreeKey;
	getChildren?: ((node: T) => readonly T[] | null | undefined) | undefined;
	hasChildren?: ((node: T) => boolean) | undefined;
	getText: (node: T) => string;
	query: string;
	/** Временное раскрытие во время поиска: ключ и раскрыт ли он. */
	expandedOverrides?: ReadonlyMap<TreeKey, boolean> | undefined;
}

interface SearchNode<T> {
	node: T;
	key: TreeKey;
	text: string;
	level: number;
	parentKey: TreeKey | null;
	hasChildren: boolean;
	isMissing: boolean;
	childKeys: TreeKey[];
	siblingIndex: number;
	siblingCount: number;
	isMatch: boolean;
	hasMatchBelow: boolean;
	subtreeHasMatch: boolean;
}

/**
 * Строки поиска: найденные узлы и их предки. Предок раскрыт и показывает только ветки с найденным,
 * найденный без найденных потомков свёрнут, пока его не раскроют: тогда видны все его дети.
 */
export function findTreeEntries<T>({
	data,
	getKey,
	getChildren,
	hasChildren,
	getText,
	query,
	expandedOverrides
}: FindTreeEntriesOptions<T>): ListEntry<T>[] {
	const needle = simplifyText(query);

	if (!needle) {
		return [];
	}

	const nodes: SearchNode<T>[] = [];
	const byKey = new Map<TreeKey, SearchNode<T>>();
	const stack: Array<{
		node: T;
		level: number;
		parentKey: TreeKey | null;
		siblingIndex: number;
		siblingCount: number;
	}> = [];
	const rootCount = data.length;

	for (let index = rootCount - 1; index >= 0; index--) {
		stack.push({
			node: data[index] as T,
			level: 0,
			parentKey: null,
			siblingIndex: index,
			siblingCount: rootCount
		});
	}

	for (let item = stack.pop(); item; item = stack.pop()) {
		const key = getKey(item.node);
		const text = getText(item.node);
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

		const node: SearchNode<T> = {
			node: item.node,
			key,
			text,
			level: item.level,
			parentKey: item.parentKey,
			hasChildren: nodeHasChildren,
			isMissing,
			childKeys,
			siblingIndex: item.siblingIndex,
			siblingCount: item.siblingCount,
			isMatch: simplifyText(text).includes(needle),
			hasMatchBelow: false,
			subtreeHasMatch: false
		};

		nodes.push(node);
		byKey.set(key, node);

		if (hasLoadedChildren) {
			const siblingCount = children.length;

			for (let index = siblingCount - 1; index >= 0; index--) {
				stack.push({
					node: children[index] as T,
					level: item.level + 1,
					parentKey: key,
					siblingIndex: index,
					siblingCount
				});
			}
		}
	}

	for (let index = nodes.length - 1; index >= 0; index--) {
		const node = nodes[index] as SearchNode<T>;

		if (node.isMatch) {
			node.subtreeHasMatch = true;
		}

		if (node.subtreeHasMatch && node.parentKey !== null) {
			const parent = byKey.get(node.parentKey);

			if (parent) {
				parent.subtreeHasMatch = true;
				parent.hasMatchBelow = true;
			}
		}
	}

	const roots: SearchNode<T>[] = [];

	for (const rootNode of data) {
		const node = byKey.get(getKey(rootNode));

		if (node?.subtreeHasMatch) {
			roots.push(node);
		}
	}

	const entries: ListEntry<T>[] = [];
	const rows: SearchNode<T>[] = [];

	for (let index = roots.length - 1; index >= 0; index--) {
		rows.push(roots[index] as SearchNode<T>);
	}

	for (let node = rows.pop(); node; node = rows.pop()) {
		const override = expandedOverrides?.get(node.key);
		const expanded = node.hasChildren && (override ?? node.hasMatchBelow);

		entries.push({
			id: node.key,
			text: node.text,
			item: node.node,
			tree: {
				level: node.level,
				hasChildren: node.hasChildren,
				expanded,
				siblingIndex: node.siblingIndex,
				siblingCount: node.siblingCount,
				isMatch: node.isMatch,
				...(node.isMissing ? { isMissing: true } : {})
			}
		});

		if (!expanded) {
			continue;
		}

		const children: SearchNode<T>[] = [];

		for (const childKey of node.childKeys) {
			const child = byKey.get(childKey);

			if (!child) {
				continue;
			}

			if (node.hasMatchBelow && !child.subtreeHasMatch) {
				continue;
			}

			children.push(child);
		}

		for (let index = children.length - 1; index >= 0; index--) {
			rows.push(children[index] as SearchNode<T>);
		}
	}

	return entries;
}
