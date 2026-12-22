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
	expandedKeys: readonly TreeKey[]
): TreeExpandActions {
	const expanded = new Set(expandedKeys);
	const nodes: Array<{ key: TreeKey; level: number; hasChildren: boolean; expanded: boolean; visible: boolean }> = [];

	const walk = (list: readonly T[], level: number, visible: boolean) => {
		for (const node of list) {
			const key = getKey(node);
			const children = getChildren?.(node);
			const hasChildren = children !== undefined && children !== null && children.length > 0;
			const nodeExpanded = hasChildren && expanded.has(key);

			nodes.push({ key, level, hasChildren, expanded: nodeExpanded, visible });

			if (hasChildren) {
				walk(children, level + 1, visible && nodeExpanded);
			}
		}
	};

	walk(data, 0, true);

	const expandedWithChildren = nodes.filter((node) => node.hasChildren && node.expanded);
	let deepest = -1;

	for (const node of expandedWithChildren) {
		if (node.level > deepest) {
			deepest = node.level;
		}
	}

	let collapseLevel: readonly TreeKey[] | null = null;

	if (deepest >= 0) {
		const remove = new Set(nodes.filter((node) => node.hasChildren && node.expanded && node.level === deepest).map((node) => node.key));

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
