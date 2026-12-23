import type { TreeKey } from './tree-types';

export interface TreeExpandActions {
	collapseLevel: readonly TreeKey[] | null;
	collapseAll: readonly TreeKey[] | null;
	expandLevel: readonly TreeKey[] | null;
	expandAll: readonly TreeKey[] | null;
}

/** Новые наборы раскрытых узлов для четырёх кнопок над деревом. */
export function getTreeExpandActions<T>(
	data: readonly T[],
	getKey: (node: T) => TreeKey,
	getChildren: ((node: T) => readonly T[] | null | undefined) | undefined,
	expandedKeys: readonly TreeKey[],
	hasChildren?: ((node: T) => boolean)
): TreeExpandActions {
	const expanded = new Set(expandedKeys);
	const nodes: Array<{ key: TreeKey; level: number; hasChildren: boolean; expanded: boolean; visible: boolean }> = [];

	// свой стек вместо рекурсии: у очень глубокого дерева стек вызовов кончается
	const stack = data.map((node) => ({ node, level: 0, visible: true })).reverse();

	for (let item = stack.pop(); item; item = stack.pop()) {
		const { node, level, visible } = item;
		const key = getKey(node);
		const children = getChildren?.(node) ?? [];
		const isMissing = children.length === 0 && (hasChildren?.(node) ?? false);
		const nodeHasChildren = children.length > 0 || isMissing;
		const nodeExpanded = nodeHasChildren && expanded.has(key);

		nodes.push({ key, level, hasChildren: nodeHasChildren, expanded: nodeExpanded, visible });

		for (let index = children.length - 1; index >= 0; index--) {
			stack.push({ node: children[index] as T, level: level + 1, visible: visible && nodeExpanded });
		}
	}

	// раскрытые внутри свёрнутых веток не считаются: на экране от них ничего не изменится
	const visibleExpanded = nodes.filter((node) => node.visible && node.expanded);
	let deepest = -1;

	for (const node of visibleExpanded) {
		if (node.level > deepest) {
			deepest = node.level;
		}
	}

	let collapseLevel: readonly TreeKey[] | null = null;

	if (deepest >= 0) {
		const remove = new Set(visibleExpanded.filter((node) => node.level === deepest).map((node) => node.key));

		collapseLevel = expandedKeys.filter((key) => !remove.has(key));
	}

	const collapseAll = expandedKeys.length === 0 ? null : [];

	const visibleCollapsed = nodes.filter((node) => node.visible && node.hasChildren && !node.expanded);
	let shallowest = Number.POSITIVE_INFINITY;

	for (const node of visibleCollapsed) {
		if (node.level < shallowest) {
			shallowest = node.level;
		}
	}

	let expandLevel: readonly TreeKey[] | null = null;

	if (shallowest !== Number.POSITIVE_INFINITY) {
		const add = visibleCollapsed.filter((node) => node.level === shallowest).map((node) => node.key);
		const next = [...expandedKeys];
		const seen = new Set(expandedKeys);

		for (const key of add) {
			if (!seen.has(key)) {
				seen.add(key);
				next.push(key);
			}
		}

		expandLevel = next;
	}

	const allWithChildren = nodes.filter((node) => node.hasChildren);
	const missing = allWithChildren.filter((node) => !expanded.has(node.key)).map((node) => node.key);
	let expandAll: readonly TreeKey[] | null = null;

	if (missing.length > 0) {
		const seen = new Set(expandedKeys);
		const next = [...expandedKeys];

		for (const key of missing) {
			if (!seen.has(key)) {
				seen.add(key);
				next.push(key);
			}
		}

		expandAll = next;
	}

	return { collapseLevel, collapseAll, expandLevel, expandAll };
}
