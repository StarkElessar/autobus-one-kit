import type { KeyboardEvent } from 'react';

import type { List } from '#internal/use-list';

import type { TreeKey } from '../tree-view';

import type { TreeNodeInfo } from './use-tree-nodes';

export interface HandleTreeKeyOptions<T> {
	event: KeyboardEvent;
	list: List<T>;
	query: string | null;
	nodesByKey: ReadonlyMap<TreeKey, TreeNodeInfo<T>>;
	changeExpanded: (key: TreeKey, next: boolean) => void;
}

/** Стрелки дерева: раскрыть узел, перейти к первому ребёнку или к родителю. */
export function handleTreeKey<T>({
	event,
	list,
	query,
	nodesByKey,
	changeExpanded
}: HandleTreeKeyOptions<T>): boolean {
	const { key, altKey, ctrlKey, metaKey, shiftKey, nativeEvent } = event;

	if (key !== 'ArrowLeft' && key !== 'ArrowRight') {
		return false;
	}

	if (altKey || ctrlKey || metaKey || shiftKey || nativeEvent.isComposing || (query ?? '').trim() !== '') {
		return false;
	}

	event.preventDefault();

	const active = list.active;

	if (!active) {
		return true;
	}

	const info = nodesByKey.get(active.id);

	if (!info) {
		return true;
	}

	if (key === 'ArrowRight') {
		if (!info.hasChildren) {
			return true;
		}

		if (active.tree?.expanded) {
			const firstChild = info.childKeys[0];

			if (firstChild !== undefined) {
				list.moveTo(firstChild);
			}
		}
		else {
			list.point(active.id);
			changeExpanded(active.id, true);
		}
	}
	else if (info.hasChildren && active.tree?.expanded) {
		list.point(active.id);
		changeExpanded(active.id, false);
	}
	else if (info.parentKey !== null) {
		list.moveTo(info.parentKey);
	}

	return true;
}
