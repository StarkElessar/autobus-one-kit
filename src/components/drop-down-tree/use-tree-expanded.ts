import { useMemo, useState } from 'react';

import type { TreeKey } from '../tree-view';

import { getAncestorKeys } from './get-ancestor-keys';
import type { TreeNodeInfo } from './use-tree-nodes';

const emptyOverrides: ReadonlyMap<TreeKey, boolean> = new Map();

export interface UseTreeExpandedOptions<T> {
	nodesByKey: ReadonlyMap<TreeKey, TreeNodeInfo<T>>;
	expandedKeys?: readonly TreeKey[] | undefined;
	defaultExpandedKeys?: readonly TreeKey[] | undefined;
	onExpandedChange?: ((keys: readonly TreeKey[]) => void) | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
}

/** Раскрытие дерева: своё или страницы и временное во время поиска. */
export function useTreeExpanded<T>({
	nodesByKey,
	expandedKeys: givenExpandedKeys,
	defaultExpandedKeys,
	onExpandedChange,
	onOpenChange
}: UseTreeExpandedOptions<T>) {
	const [ownExpandedKeys, setOwnExpandedKeys] = useState<readonly TreeKey[]>(() => [...(defaultExpandedKeys ?? [])]);
	const [searchExpanded, setSearchExpanded] = useState<ReadonlyMap<TreeKey, boolean>>(emptyOverrides);
	const expandedKeys = givenExpandedKeys === undefined ? ownExpandedKeys : givenExpandedKeys;
	const expandedSet = useMemo(() => new Set(expandedKeys), [expandedKeys]);

	return {
		expandedSet,
		searchExpanded,
		/** Раскрывает всё, что закрывает эти узлы. */
		expandAncestors: (keys: readonly TreeKey[]) => {
			const missing = getAncestorKeys({ keys, nodesByKey }).filter((key) => !expandedSet.has(key));

			if (missing.length === 0) {
				return;
			}

			const next = [...expandedKeys, ...missing];

			if (givenExpandedKeys === undefined) {
				setOwnExpandedKeys(next);
			}

			onExpandedChange?.(next);
		},
		changeExpanded: (key: TreeKey, next: boolean, isSearch = false) => {
			if (isSearch) {
				setSearchExpanded((previous) => {
					if (previous.get(key) === next) {
						return previous;
					}

					const map = new Map(previous);

					map.set(key, next);

					return map;
				});

				return;
			}

			const current = givenExpandedKeys === undefined ? ownExpandedKeys : givenExpandedKeys;

			if (current.includes(key) === next) {
				return;
			}

			const nextKeys = next ? [...current, key] : current.filter((candidate) => candidate !== key);

			if (givenExpandedKeys === undefined) {
				setOwnExpandedKeys(nextKeys);
			}

			onExpandedChange?.(nextKeys);
		},
		handleOpenChange: (next: boolean) => {
			if (!next) {
				setSearchExpanded(emptyOverrides);
			}

			onOpenChange?.(next);
		},
		type: (next: string, typeSearch: (value: string) => void) => {
			setSearchExpanded(emptyOverrides);
			typeSearch(next);
		}
	};
}
