import {
	useCallback,
	useLayoutEffect,
	useMemo,
	useRef,
	useState
} from 'react';

import {
	type DataColumn,
	DataGrid,
	type DataGridProps,
	type GridFeature,
	type GridQuery,
	type GridSort,
	type RowKey
} from '../grid';
import type { TreeDropPosition, TreeKey } from '../tree-view';

import type { TreeLayout } from './build-tree-layout';
import { TreeListBar } from './tree-list-bar';
import { treeLayoutKey, type TreeListDropEvent } from './tree-list-types';
import { useGridTree } from './use-grid-tree';
import { useTreeListDrag } from './use-tree-list-drag';

type GridPart<T> = Omit<DataGridProps<T>,
	'query' | 'onQueryChange' | 'total' | 'pageSizes' | 'maxPageButtons' | 'onRefresh' | 'pager' | 'groupable' | 'manualGroups' |
	'getGroupInfo'>;

export type TreeListProps<T> = Omit<GridPart<T>, 'onDrop'> & {
	getParentKey: (row: T) => TreeKey | null | undefined;
	treeColumn?: string | undefined;
	expandedKeys?: readonly TreeKey[] | undefined;
	defaultExpandedKeys?: readonly TreeKey[] | undefined;
	onExpandedChange?: ((keys: readonly TreeKey[]) => void) | undefined;
	/** Дети есть, хотя в данных их ещё нет. */
	hasChildren?: ((row: T) => boolean) | undefined;
	/** Загружает детей: страница кладёт их в свои данные. Отказ сворачивает строку. */
	onLoadChildren?: ((row: T) => Promise<unknown>) | undefined;
	sort?: GridSort | null | undefined;
	defaultSort?: GridSort | null | undefined;
	onSortChange?: ((sort: GridSort | null) => void) | undefined;
	/** Сортирует страница, например запросом на сервер: таблица только сообщает `onSortChange` и порядок `rows` не меняет. */
	manualSort?: boolean | undefined;
	expandButtons?: boolean | undefined;
	draggable?: boolean | undefined;
	canDrop?: ((row: T, target: T, position: TreeDropPosition) => boolean) | undefined;
	/**
	 * Строку перенесли. С подгрузкой: если сбросили внутрь незагруженной ветки, сначала загрузите её детей. Ветка, в которой
	 * есть хоть один ребёнок, считается загруженной, и остальных дерево не попросит.
	 */
	onDrop?: ((event: TreeListDropEvent<T>) => void) | undefined;
};

interface ColumnSortSource<T> {
	type?: string | undefined;
	id?: string | undefined;
	field?: string | undefined;
	value?: ((row: T) => unknown) | undefined;
}

/** Таблица-дерево поверх `DataGrid`: раскладка, раскрытие, сортировка соседей и перенос строк. */
export function TreeList<T>({
	rows,
	getRowKey,
	getParentKey,
	columns,
	features = [],
	loading,
	selectedKeys,
	onSelectedKeysChange,
	treeColumn,
	expandedKeys: givenExpandedKeys,
	defaultExpandedKeys,
	onExpandedChange,
	hasChildren,
	onLoadChildren,
	sort: givenSort,
	defaultSort,
	onSortChange,
	manualSort = false,
	expandButtons = false,
	draggable = false,
	canDrop,
	onDrop,
	...rest
}: TreeListProps<T>) {
	const [ownExpandedKeys, setOwnExpandedKeys] = useState<readonly TreeKey[]>(() => [...(defaultExpandedKeys ?? [])]);
	const expandedKeys = givenExpandedKeys === undefined ? ownExpandedKeys : givenExpandedKeys;
	const [scrollRequest, setScrollRequest] = useState<{ key: RowKey } | null>(null);
	const changeExpanded = useCallback(
		(keys: readonly TreeKey[]) => {
			// человек сам раскрывает ветки: к выбранной строке таблица уже не прыгает
			setScrollRequest(null);

			if (givenExpandedKeys === undefined) {
				setOwnExpandedKeys(keys);
			}

			onExpandedChange?.(keys);
		},
		[givenExpandedKeys, onExpandedChange]
	);
	const [ownSort, setOwnSort] = useState<GridSort | null>(() => defaultSort ?? null);
	const currentSort = givenSort === undefined ? ownSort : givenSort ?? null;
	const query = useMemo<GridQuery>(
		// страниц нет, поэтому размер постоянный: на новый `query` грид прокручивает к началу
		() => ({ page: 1, pageSize: 1, sort: currentSort }),
		[currentSort]
	);
	const changeQuery = useCallback(
		(next: GridQuery) => {
			const nextSort = next.sort ?? null;

			if (givenSort === undefined) {
				setOwnSort(nextSort);
			}

			onSortChange?.(nextSort);
		},
		[givenSort, onSortChange]
	);
	const preparedColumns = useMemo(
		() => columns.map((column): DataColumn<T> => {
			if (column.type === 'actions') {
				return column;
			}

			const source = column as ColumnSortSource<T>;
			const hasSource = source.field !== undefined || source.value !== undefined;

			return manualSort || hasSource || column.sortable === false ? column : { ...column, sortable: false };
		}),
		[columns, manualSort]
	);
	const sortSources = useMemo(
		() => {
			const sources = new Map<string, ColumnSortSource<T>>();

			for (const column of columns) {
				const source = column as ColumnSortSource<T>;

				if (source.type === undefined || source.type === 'actions') {
					continue;
				}

				if (source.field === undefined && source.value === undefined) {
					continue;
				}

				const id = source.id ?? source.field;

				if (id !== undefined) {
					sources.set(id, source);
				}
			}

			return sources;
		},
		[columns]
	);
	const treeFeature = useGridTree<T>({
		rows,
		getRowKey,
		getParentKey,
		treeColumn,
		expandedKeys,
		onExpandedChange: changeExpanded,
		hasChildren,
		onLoadChildren,
		sort: manualSort ? null : currentSort,
		getSortValue: useCallback(
			(row: T, columnId: string): unknown => {
				const source = sortSources.get(columnId);

				if (!source) {
					return undefined;
				}

				// строки дат ISO сравнивает compareSortValues
				return source.value
					? source.value(row)
					: source.field === undefined ? undefined : row[source.field as keyof T];
			},
			[sortSources]
		),
		loading
	});
	const layout = (treeFeature as GridFeature<T> & { [treeLayoutKey]: TreeLayout<T> })[treeLayoutKey];
	const expandKey = useCallback(
		(key: TreeKey) => {
			if (expandedKeys.includes(key)) {
				return;
			}

			changeExpanded([...expandedKeys, key]);
		},
		[expandedKeys, changeExpanded]
	);
	const dragFeature = useTreeListDrag<T>({
		enabled: draggable && !loading,
		rows,
		getRowKey,
		layout,
		sort: currentSort,
		canDrop,
		onDrop,
		onExpand: expandKey
	});
	const getChildren = useCallback(
		(row: T) => layout.childrenByKey.get(getRowKey(row)),
		[layout, getRowKey]
	);
	const expandFeature: GridFeature<T> | null = expandButtons
		? {
			renderTop: () => (
				<TreeListBar
					roots={layout.roots}
					getKey={getRowKey}
					getChildren={getChildren}
					expandedKeys={expandedKeys}
					onExpandedChange={changeExpanded}
					hasChildren={hasChildren}
				/>
			)
		}
		: null;
	const previousSelectedRef = useRef<readonly RowKey[] | undefined>(undefined);
	/** Строка, которую человек только что выбрал сам: она у него перед глазами. */
	const ownSelectedRef = useRef<RowKey | undefined>(undefined);
	const changeSelected = (keys: readonly RowKey[]) => {
		ownSelectedRef.current = keys.length === 1 ? keys[0] : undefined;
		onSelectedKeysChange?.(keys);
	};
	const allFeatures: Array<GridFeature<T>> = [
		treeFeature,
		...features,
		dragFeature,
		{ scrollToRow: scrollRequest ?? undefined },
		...expandFeature ? [expandFeature] : []
	];

	useLayoutEffect(
		() => {
			const previous = previousSelectedRef.current;
			const singleKey = selectedKeys?.length === 1 ? selectedKeys[0] : undefined;

			previousSelectedRef.current = selectedKeys;

			if (singleKey !== undefined && previous?.length === 1 && previous[0] === singleKey) {
				return;
			}

			// снятая отметка, после которой осталась одна строка, к ней не ведёт: ведёт только новая и от страницы
			const isGiven = singleKey !== undefined && !previous?.includes(singleKey) && singleKey !== ownSelectedRef.current;

			ownSelectedRef.current = undefined;
			setScrollRequest(isGiven ? { key: singleKey } : null);
		},
		[selectedKeys]
	);

	return (
		<DataGrid
			{...rest}
			columns={preparedColumns}
			rows={rows}
			getRowKey={getRowKey}
			loading={loading}
			selectedKeys={selectedKeys}
			onSelectedKeysChange={changeSelected}
			query={query}
			onQueryChange={changeQuery}
			total={undefined}
			pager={false}
			groupable={false}
			features={allFeatures}
		/>
	);
}
