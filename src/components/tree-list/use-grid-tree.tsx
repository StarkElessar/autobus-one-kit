import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';

import { useLocale } from '#internal/kit-context';

import type { GridSort } from '../grid/query/query';
import type { GridColumn } from '../grid/table/column';
import type { GridFeature } from '../grid/table/feature';
import type { GridLines } from '../grid/table/grid-line';
import { useGridRows } from '../grid/table/use-grid-rows';
import type { TreeKey } from '../tree-view/tree-types';
import { useLoadChildren } from '../tree-view/use-load-children';

import { buildTreeLayout, type TreeLayout } from './build-tree-layout';
import { TreeCell } from './tree-cell';
import { treeLayoutKey } from './tree-list-types';

export interface GridTreeOptions<T> {
	/** Те же строки, что у грида. */
	rows: readonly T[];
	getRowKey: (row: T) => TreeKey;
	getParentKey: (row: T) => TreeKey | null | undefined;
	treeColumn?: string | undefined;
	expandedKeys: readonly TreeKey[];
	onExpandedChange: (keys: readonly TreeKey[]) => void;
	/** Дети есть, хотя в данных их ещё нет. */
	hasChildren?: ((row: T) => boolean) | undefined;
	/** Загружает детей: страница кладёт их в свои данные. Отказ сворачивает строку. */
	onLoadChildren?: ((row: T) => Promise<unknown>) | undefined;
	/** Сортировка соседей; `null`: порядок `rows`. */
	sort?: GridSort | null | undefined;
	/** Значение строки для сортировки по колонке; `undefined`: колонка не сортируется. */
	getSortValue?: ((row: T, columnId: string) => unknown) | undefined;
	/** То же, что у грида: пока идёт загрузка с пустым `rows`, дерево держит прежние строки. */
	loading?: boolean | undefined;
}

const isServiceColumn = ({ id }: { id: string }) => id.startsWith('$');

/** Слой дерева поверх грида: порядок и видимость строк, колонка-дерево и атрибуты строк. */
export function useGridTree<T>({
	rows,
	getRowKey,
	getParentKey,
	treeColumn,
	expandedKeys,
	onExpandedChange,
	hasChildren,
	onLoadChildren,
	sort,
	getSortValue,
	loading = false
}: GridTreeOptions<T>): GridFeature<T> {
	const locale = useLocale();
	const shownRows = useGridRows(rows, loading);
	const layout = useMemo(
		() => buildTreeLayout({
			rows: shownRows,
			getRowKey,
			getParentKey,
			expandedKeys,
			hasChildren,
			sort: sort ?? null,
			getSortValue,
			locale
		}),
		[shownRows, getRowKey, getParentKey, expandedKeys, hasChildren, sort, getSortValue, locale]
	);
	const latestRef = useRef({ expandedKeys, onExpandedChange, layout });
	// ячейка знает ключ строки только текстом из её атрибутов
	const toggle = useCallback(
		(textKey: string) => {
			const latest = latestRef.current;
			const key = latest.layout.byTextKey.get(textKey)?.key;

			if (key === undefined) {
				return;
			}

			const next = latest.expandedKeys.includes(key)
				? latest.expandedKeys.filter((item) => item !== key)
				: [...latest.expandedKeys, key];

			latest.onExpandedChange(next);
		},
		[]
	);

	const getLoadRow = useCallback(
		(key: TreeKey) => {
			const node = layout.byKey.get(key);

			return node
				? { node: node.row, expanded: node.expanded, isMissing: node.isMissing }
				: undefined;
		},
		[layout]
	);

	const collapseLoaded = useCallback(
		(key: TreeKey) => {
			if (!expandedKeys.includes(key)) {
				return;
			}

			onExpandedChange(expandedKeys.filter((candidate) => candidate !== key));
		},
		[expandedKeys, onExpandedChange]
	);

	const { loadingKeys, needChildren } = useLoadChildren<T>({
		getRow: getLoadRow,
		loading,
		onLoadChildren,
		onCollapse: collapseLoaded
	});

	const requestChildren = useCallback(
		(textKey: string) => {
			const key = latestRef.current.layout.byTextKey.get(textKey)?.key;

			if (key !== undefined) {
				needChildren(key);
			}
		},
		[needChildren]
	);

	const feature: GridFeature<T> & { [treeLayoutKey]: TreeLayout<T> } = {
		// колонки не зависят от раскладки: иначе грид перерисует все строки на каждое раскрытие (GT-9)
		columns: useCallback(
			(given: ReadonlyArray<GridColumn<T>>) => {
				const visible = given.filter((column) => !column.hidden && !isServiceColumn(column));
				// закреплённые грид ставит первыми
				const ordered = [...visible.filter(({ pinned }) => pinned), ...visible.filter(({ pinned }) => !pinned)];
				const tree = treeColumn === undefined
					? ordered[0]
					: ordered.find(({ id }) => id === treeColumn) ?? ordered[0];

				if (!tree) {
					return given;
				}

				return given.map((column) => {
					if (column.id !== tree.id) {
						return column;
					}

					const { edit } = column;

					return {
						...column,
						cell: (row: T) => (
							<TreeCell onToggle={toggle} onNeedChildren={requestChildren}>
								{column.cell(row)}
							</TreeCell>
						),
						edit: edit && ((editor) => (
							<TreeCell onToggle={toggle} onNeedChildren={requestChildren} isEditing>
								{edit(editor)}
							</TreeCell>
						))
					};
				});
			},
			[treeColumn, toggle, requestChildren]
		),
		lines: useCallback((): GridLines<T> => layout.rows.map(({ row }) => row), [layout]),
		getRowAttributes: useCallback(
			(row: T) => {
				const key = getRowKey(row);
				const node = layout.byKey.get(key);

				if (!node) {
					return undefined;
				}

				const isLoading = loadingKeys.has(key);
				const isMissing = !loading && node.isMissing && node.expanded;

				return {
					'aria-busy': node.expanded && isLoading || undefined,
					'data-tree-key': String(key),
					'data-tree-level': node.level,
					'data-tree-expanded': node.hasChildren ? (node.expanded ? 'true' : 'false') : undefined,
					'data-tree-missing': isMissing ? 'true' : undefined,
					'data-tree-loading': isLoading ? 'true' : undefined
				};
			},
			[layout, getRowKey, loading, loadingKeys]
		),
		[treeLayoutKey]: layout
	};

	useLayoutEffect(() => {
		latestRef.current = { expandedKeys, onExpandedChange, layout };
	});

	return feature;
}
