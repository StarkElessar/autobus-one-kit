import { type RefObject, useCallback, useMemo } from 'react';

import type { ListEntry } from '#internal/list';
import { useSearchList } from '#internal/use-search-list';

import type { TreeKey } from '../tree-view';
import { getTreeCheckState } from '../tree-view/tree-check-state';
import { useLoadChildren } from '../tree-view/use-load-children';

import { applyTreeCheck } from './apply-tree-check';
import { applyTreeLoading } from './apply-tree-loading';
import { buildTreeEntries } from './build-tree-entries';
import { findTreeEntries } from './find-tree-entries';
import { getTopCheckedKeys } from './get-top-checked-keys';
import { handleTreeKey } from './handle-tree-key';
import { useRevealSelected } from './use-reveal-selected';
import { useTreeExpanded } from './use-tree-expanded';
import type { TreeNodes } from './use-tree-nodes';

const none: never[] = [];
const isSearchStart = <T>(entry: ListEntry<T>) => Boolean(entry.tree?.isMatch);

export interface UseTreeEntriesOptions<T> {
	controlRef: RefObject<HTMLInputElement | null>;
	nodes: TreeNodes<T>;
	data: readonly T[];
	getKey: (node: T) => TreeKey;
	getChildren?: ((node: T) => readonly T[] | null | undefined) | undefined;
	hasChildren?: ((node: T) => boolean) | undefined;
	onLoadChildren?: ((node: T) => Promise<unknown>) | undefined;
	getText: (node: T) => string;
	loading: boolean;
	readOnly: boolean;
	multiple: boolean;
	checkChildren?: boolean | undefined;
	expandedKeys?: readonly TreeKey[] | undefined;
	defaultExpandedKeys?: readonly TreeKey[] | undefined;
	onExpandedChange?: ((keys: readonly TreeKey[]) => void) | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
	/** Выбранный ключ у одиночного выбора. */
	value?: TreeKey | null | undefined;
	/** Отмеченные ключи у множественного выбора. */
	selectedKeys?: readonly TreeKey[] | undefined;
	onChoose: (entry: ListEntry<T>) => void;
}

/** Видимые строки дерева, раскрытие, поиск и клавиши: общее для одиночного и множественного выбора. */
export function useTreeEntries<T>({
	controlRef,
	nodes,
	data,
	getKey,
	getChildren,
	hasChildren,
	onLoadChildren,
	getText,
	loading,
	readOnly,
	multiple,
	checkChildren = false,
	expandedKeys,
	defaultExpandedKeys,
	onExpandedChange,
	onOpenChange,
	value,
	selectedKeys: givenSelectedKeys,
	onChoose
}: UseTreeEntriesOptions<T>) {
	const { allNodes, nodesByKey } = nodes;
	const valueKeys = useMemo<readonly TreeKey[]>(() => value === undefined || value === null ? none : [value], [value]);
	const selectedKeys = givenSelectedKeys ?? valueKeys;
	const checkedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
	const checkState = useMemo(
		() => multiple && checkChildren
			? getTreeCheckState(data, getKey, getChildren, selectedKeys, true)
			: null,
		[multiple, checkChildren, data, getKey, getChildren, selectedKeys]
	);
	const displayKeys = useMemo<readonly TreeKey[]>(
		() => {
			if (!multiple) {
				return none;
			}

			if (!checkChildren || !checkState) {
				return selectedKeys;
			}

			return getTopCheckedKeys({ checkedKeys: selectedKeys, stateByKey: checkState.stateByKey, nodesByKey });
		},
		[multiple, checkChildren, checkState, selectedKeys, nodesByKey]
	);
	const checkedNodeKeys: readonly TreeKey[] = multiple
		? checkChildren && checkState ? checkState.checkedKeys : selectedKeys
		: none;
	const shownKeys = multiple ? displayKeys : selectedKeys;
	const expanded = useTreeExpanded({
		nodesByKey,
		expandedKeys,
		defaultExpandedKeys,
		onExpandedChange,
		onOpenChange
	});
	const checkedEntries = useMemo(
		() => applyTreeCheck(
			buildTreeEntries({ data, getKey, getChildren, hasChildren, getText, expandedKeys: expanded.expandedSet }),
			multiple,
			checkChildren,
			checkState,
			checkedSet
		),
		[data, getKey, getChildren, hasChildren, getText, expanded.expandedSet, multiple, checkChildren, checkState, checkedSet]
	);
	const findOwnEntries = useCallback(
		(query: string) => {
			if (!query.trim()) {
				return checkedEntries;
			}

			const found = findTreeEntries({
				data,
				getKey,
				getChildren,
				hasChildren,
				getText,
				query,
				expandedOverrides: expanded.searchExpanded
			});

			return applyTreeCheck(found, multiple, checkChildren, checkState, checkedSet);
		},
		[
			data,
			getKey,
			getChildren,
			hasChildren,
			getText,
			multiple,
			checkChildren,
			checkState,
			checkedSet,
			expanded.searchExpanded,
			checkedEntries
		]
	);
	const getStartSelected = (): TreeKey | null => {
		if (shownKeys.length < 2) {
			return shownKeys[0] ?? null;
		}

		const shown = new Set(shownKeys);
		const first = allNodes.find((node) => shown.has(getKey(node)));

		return first === undefined ? null : getKey(first);
	};
	const search = useSearchList<T>({
		controlRef,
		entries: checkedEntries,
		loading,
		readOnly,
		onOpenChange: expanded.handleOpenChange,
		onSearchChange: undefined,
		minSearchLength: 3,
		value: multiple ? undefined : value,
		getStart: getStartSelected,
		onChoose,
		findEntries: findOwnEntries,
		isStart: isSearchStart,
		onTreeKey: (event, list, query) => handleTreeKey({
			event,
			list,
			query,
			nodesByKey,
			changeExpanded: expanded.changeExpanded
		}),
		popupRole: 'tree'
	});
	const entriesByKey = useMemo(
		() => {
			const map = new Map<TreeKey, ListEntry<T>>();

			for (const entry of checkedEntries) {
				map.set(entry.id, entry);
			}

			// поиск сворачивает ветки на время, под ним узел остаётся раскрытым
			for (const entry of search.list.entries) {
				if (entry.tree?.expanded || !map.has(entry.id)) {
					map.set(entry.id, entry);
				}
			}

			return map;
		},
		[checkedEntries, search.list.entries]
	);
	const getLoadRow = useCallback(
		(key: TreeKey) => {
			const entry = entriesByKey.get(key);

			if (!entry || !entry.tree || entry.item === null) {
				return undefined;
			}

			return {
				node: entry.item,
				expanded: entry.tree.expanded,
				isMissing: entry.tree.isMissing === true
			};
		},
		[entriesByKey]
	);
	const collapseLoaded = (key: TreeKey) => {
		expanded.changeExpanded(key, false);

		if (search.isSearching) {
			expanded.changeExpanded(key, false, true);
		}
	};
	const { loadingKeys, needChildren } = useLoadChildren<T>({
		getRow: getLoadRow,
		loading,
		onLoadChildren,
		onCollapse: collapseLoaded
	});
	const list = useMemo(
		() => {
			const loaded = applyTreeLoading(search.list.entries, loadingKeys);

			if (loaded === search.list.entries) {
				return search.list;
			}

			const active = search.list.active;
			const nextActive = active === null
				? null
				: loaded.find((entry) => entry.id === active.id) ?? null;

			return { ...search.list, entries: loaded, active: nextActive };
		},
		[search.list, loadingKeys]
	);

	useRevealSelected({
		keys: shownKeys,
		nodesByKey,
		isOpen: search.isOpen,
		isSearching: search.isSearching,
		loading,
		onReveal: (keys, isFirst) => {
			expanded.expandAncestors(keys);

			if (isFirst) {
				search.list.reset(getStartSelected());
			}
		}
	});

	return {
		allNodes,
		checkedKeys: checkedNodeKeys,
		displayKeys,
		checkState,
		list,
		needChildren,
		query: search.query,
		isSearching: search.isSearching,
		empty: search.empty,
		isOpen: search.isOpen,
		show: search.show,
		close: search.close,
		handleBlur: search.handleBlur,
		type: (next: string) => {
			expanded.type(next, search.type);
		},
		handleKey: search.handleKey,
		comboboxProps: search.comboboxProps,
		toggleKey: (key: TreeKey) => {
			search.list.point(key);

			const entry = search.list.entries.find((candidate) => candidate.id === key);
			const isSearch = Boolean(search.query?.trim());

			expanded.changeExpanded(key, !(entry?.tree?.expanded ?? false), isSearch);
		}
	};
}
