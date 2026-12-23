import { useLayoutEffect, useRef } from 'react';

import type { TreeKey } from '../tree-view';

import type { TreeNodeInfo } from './use-tree-nodes';

interface RevealSelectedOptions {
	/** Выбранные узлы, как они стоят в поле. */
	keys: readonly TreeKey[];
	nodesByKey: ReadonlyMap<TreeKey, TreeNodeInfo<unknown>>;
	isOpen: boolean;
	isSearching: boolean;
	loading: boolean;
	/** Показать узлы. `isFirst`: список только что открыт или узлы в нём только что появились. */
	onReveal: (keys: readonly TreeKey[], isFirst: boolean) => void;
}

/**
 * Показывает выбранные узлы в открытом списке: при открытии, когда пришли узлы и когда сменилось значение.
 * Каждый один раз: ветку, которую человек потом свернул, снова не раскрывает. Узел из подгруженной ветки не показывает:
 * раскрыта она или нет, человек уже решил.
 */
export function useRevealSelected({
	keys,
	nodesByKey,
	isOpen,
	isSearching,
	loading,
	onReveal
}: RevealSelectedOptions) {
	const seenRef = useRef<ReadonlySet<TreeKey>>(new Set());
	const isStartedRef = useRef(false);
	/** Чего не хватало в прошлый раз: выбранных ключей не было среди узлов. */
	const lastRef = useRef({ keys, nodesByKey });

	useLayoutEffect(() => {
		if (!isOpen) {
			seenRef.current = new Set();
			isStartedRef.current = false;

			return;
		}

		if (loading || nodesByKey.size === 0) {
			return;
		}

		const isFirst = !isStartedRef.current;
		const seen = seenRef.current;
		const next = new Set<TreeKey>();
		const fresh: TreeKey[] = [];
		const last = lastRef.current;

		const isLoadedBranch = (key: TreeKey) => {
			if (!last.keys.includes(key)) {
				return false;
			}

			for (let parent = nodesByKey.get(key)?.parentKey ?? null; parent !== null; parent = nodesByKey.get(parent)?.parentKey ?? null) {
				const before = last.nodesByKey.get(parent);

				if (before) {
					return before.hasChildren && before.childKeys.length === 0;
				}
			}

			return false;
		};

		for (const key of keys) {
			if (seen.has(key)) {
				next.add(key);
			}
			else if (nodesByKey.has(key)) {
				next.add(key);

				if (isFirst || !isLoadedBranch(key)) {
					fresh.push(key);
				}
			}
		}

		seenRef.current = next;
		isStartedRef.current = true;
		lastRef.current = { keys, nodesByKey };

		// раскрытие во время поиска временное, дерево под ним не трогаем
		if (fresh.length > 0 && !isSearching) {
			onReveal(fresh, isFirst);
		}
	});
}
