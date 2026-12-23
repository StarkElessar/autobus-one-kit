import styles from './tree-view.module.scss';

import { defaultRangeExtractor, type Range, useVirtualizer } from '@tanstack/react-virtual';
import cn from 'classnames';
import {
	type ComponentPropsWithRef,
	type KeyboardEvent as ReactKeyboardEvent,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState
} from 'react';

import { useTranslate } from '#internal/kit-context';
import { useMergedRef } from '#internal/use-merged-ref';

import { findTreeNode } from './find-tree-node';
import { flattenTree } from './flatten-tree';
import { isInDisabledFieldset } from './is-in-disabled-fieldset';
import { isTreeControl } from './is-tree-control';
import { toggleTreeCheck } from './toggle-tree-check';
import { getTreeCheckState, type TreeCheckState } from './tree-check-state';
import { TreeItem } from './tree-item';
import { getTreeKeyCommand } from './tree-keyboard';
import type { TreeCheckedDetails, TreeDropEvent, TreeDropPosition, TreeItemState, TreeKey } from './tree-types';
import { useLoadChildren } from './use-load-children';
import { useTreeDrag } from './use-tree-drag';

/** Высота строки до измерения: одна строка текста с отступами Kendo. */
const estimatedRowHeight = 29;
const emptyCheckState: TreeCheckState = { checkedKeys: [], indeterminateKeys: [], stateByKey: new Map() };

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onDrop' | 'onSelect' | 'onChange' | 'dangerouslySetInnerHTML'>;

export interface TreeViewProps<T> extends NativeProps {
	/** Корневые узлы. */
	data: readonly T[];
	/** Ключ узла. */
	getKey: (node: T) => TreeKey;
	/** Дети узла. Нет или пусто: лист. */
	getChildren?: ((node: T) => readonly T[] | null | undefined) | undefined;
	/** Дети есть, хотя в данных их ещё нет. */
	hasChildren?: ((node: T) => boolean) | undefined;
	/** Загружает детей: страница кладёт их в свои данные. Отказ сворачивает узел. */
	onLoadChildren?: ((node: T) => Promise<unknown>) | undefined;
	/** Текст узла. */
	getText: (node: T) => string;
	/** Своя разметка вместо текста. */
	renderItem?: ((node: T, state: TreeItemState) => ReactNode) | undefined;
	/** Высота области прокрутки. */
	height?: number | string | undefined;
	expandedKeys?: readonly TreeKey[] | undefined;
	defaultExpandedKeys?: readonly TreeKey[] | undefined;
	onExpandedChange?: ((keys: readonly TreeKey[]) => void) | undefined;
	/** Можно выбрать один узел. По умолчанию да. */
	selectable?: boolean | undefined;
	selectedKey?: TreeKey | null | undefined;
	defaultSelectedKey?: TreeKey | null | undefined;
	onSelectedKeyChange?: ((key: TreeKey | null, node: T | null) => void) | undefined;
	/** У каждого узла флажок. По умолчанию нет. */
	checkboxes?: boolean | undefined;
	/** Отметка узла отмечает всех его потомков. По умолчанию нет. */
	checkChildren?: boolean | undefined;
	checkedKeys?: readonly TreeKey[] | undefined;
	defaultCheckedKeys?: readonly TreeKey[] | undefined;
	onCheckedChange?: ((keys: readonly TreeKey[], details: TreeCheckedDetails) => void) | undefined;
	/** Узел можно перенести указателем. По умолчанию нет. */
	draggable?: boolean | undefined;
	canDrop?: ((node: T, target: T, position: TreeDropPosition) => boolean) | undefined;
	/**
	 * Узел перенесли. С подгрузкой: если сбросили внутрь незагруженной ветки, сначала загрузите её детей. Ветка, в которой
	 * есть хоть один ребёнок, считается загруженной, и остальных дерево не попросит.
	 */
	onDrop?: ((event: TreeDropEvent<T>) => void) | undefined;
	/** Правая кнопка мыши по узлу. */
	onItemContextMenu?: ((node: T, event: ReactMouseEvent<HTMLElement>) => void) | undefined;
	/** Вместо узлов, когда их нет. */
	emptyText?: ReactNode | undefined;
	loading?: boolean | undefined;
	disabled?: boolean | undefined;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
}

/** Дерево узлов с виртуализацией строк: раскрытие, выбор, флажки, клавиатура и перенос. */
export function TreeView<T>({
	data,
	getKey,
	getChildren,
	hasChildren,
	onLoadChildren,
	getText,
	renderItem,
	height,
	expandedKeys: givenExpandedKeys,
	defaultExpandedKeys,
	onExpandedChange,
	selectable = true,
	selectedKey: givenSelectedKey,
	defaultSelectedKey,
	onSelectedKeyChange,
	checkboxes = false,
	checkChildren = false,
	checkedKeys: givenCheckedKeys,
	defaultCheckedKeys,
	onCheckedChange,
	draggable = false,
	canDrop,
	onDrop,
	onItemContextMenu,
	emptyText,
	loading = false,
	disabled = false,
	'aria-label': ariaLabel,
	'aria-labelledby': ariaLabelledBy,
	ref,
	className,
	style,
	...rest
}: TreeViewProps<T>) {
	const translate = useTranslate();
	const rootRef = useRef<HTMLDivElement>(null);
	const scrollerRef = useRef<HTMLDivElement>(null);
	const localSelectRef = useRef<TreeKey | null>(null);
	const missingSelectedRef = useRef<TreeKey | null>(null);
	const previousSelectedRef = useRef<TreeKey | null | undefined>(undefined);
	const pendingScrollRef = useRef<TreeKey | null>(null);
	const mergedRef = useMergedRef(rootRef, ref);
	const [ownExpandedKeys, setOwnExpandedKeys] = useState<readonly TreeKey[]>(() => [...(defaultExpandedKeys ?? [])]);
	const expandedKeys = givenExpandedKeys === undefined ? ownExpandedKeys : givenExpandedKeys;
	const expandedSet = useMemo(() => new Set(expandedKeys), [expandedKeys]);
	const [ownSelectedKey, setOwnSelectedKey] = useState<TreeKey | null>(defaultSelectedKey ?? null);
	const selectedKey = givenSelectedKey === undefined ? ownSelectedKey : givenSelectedKey;
	const [ownCheckedKeys, setOwnCheckedKeys] = useState<readonly TreeKey[]>(() => [...(defaultCheckedKeys ?? [])]);
	const checkedKeys = givenCheckedKeys === undefined ? ownCheckedKeys : givenCheckedKeys;
	const [focusKey, setFocusKey] = useState<TreeKey | null>(null);
	const [focusRequest, setFocusRequest] = useState<{ key: TreeKey } | null>(null);
	const flat = useMemo(
		() => flattenTree(data, getKey, getChildren, expandedSet, hasChildren),
		[data, getKey, getChildren, expandedSet, hasChildren]
	);
	const checkState = useMemo(
		() => checkboxes
			? getTreeCheckState(data, getKey, getChildren, checkedKeys, checkChildren)
			: emptyCheckState,
		[checkboxes, data, getKey, getChildren, checkedKeys, checkChildren]
	);
	const focusIndex = focusKey === null ? undefined : flat.indexByKey.get(focusKey);
	const effectiveFocusKey = focusKey !== null && focusIndex !== undefined ? focusKey : null;
	const selectedVisible = selectedKey !== null && flat.rowByKey.has(selectedKey) ? selectedKey : null;
	const firstKey = flat.rows[0]?.key ?? null;
	const interactive = !disabled && !loading;
	const tabbableKey = interactive ? effectiveFocusKey ?? selectedVisible ?? firstKey : null;
	const keepFocusIndex = focusIndex ?? -1;
	const [draggingKey, setDraggingKey] = useState<TreeKey | null>(null);
	const keepDraggingIndex = draggingKey === null ? -1 : flat.indexByKey.get(draggingKey) ?? -1;
	const keepTabIndex = tabbableKey === null ? -1 : flat.indexByKey.get(tabbableKey) ?? -1;
	const getVirtualKey = useCallback(
		(index: number) => {
			const row = flat.rows[index];

			return row ? row.keyText : String(index);
		},
		[flat]
	);

	// eslint-disable-next-line react-hooks/incompatible-library -- правило для React Compiler, кит собирается без него
	const virtualizer = useVirtualizer({
		count: flat.rows.length,
		getScrollElement: () => scrollerRef.current,
		estimateSize: () => estimatedRowHeight,
		getItemKey: getVirtualKey,
		rangeExtractor: useCallback(
			(range: Range) => {
				const indexes = defaultRangeExtractor(range);
				// Узел с фокусом, узел, в который входит Tab, и узел, который несут, остаются в разметке, даже когда их прокрутили
				const extra = [keepFocusIndex, keepTabIndex, keepDraggingIndex].filter((index) => index >= 0 && !indexes.includes(index));

				return extra.length === 0
					? indexes
					: [...new Set([...indexes, ...extra])].sort((first, second) => first - second);
			},
			[keepFocusIndex, keepTabIndex, keepDraggingIndex]
		),
		overscan: 10
	});
	const virtualItems = virtualizer.getVirtualItems();
	const latestRef = useRef({
		data,
		getKey,
		getChildren,
		expandedKeys,
		expandedSet,
		givenExpandedKeys,
		onExpandedChange,
		selectable,
		selectedKey,
		onSelectedKeyChange,
		checkboxes,
		checkChildren,
		checkedKeys,
		givenCheckedKeys,
		onCheckedChange,
		disabled,
		loading,
		onItemContextMenu,
		flat
	});

	const setExpandedKey = useCallback(
		(key: TreeKey, nextExpanded: boolean, force = false) => {
			const latest = latestRef.current;

			if (!force && (latest.disabled || latest.loading)) {
				return;
			}

			const isExpanded = latest.expandedSet.has(key);

			if (isExpanded === nextExpanded) {
				return;
			}

			const next = isExpanded
				? latest.expandedKeys.filter((candidate) => candidate !== key)
				: [...latest.expandedKeys, key];

			if (latest.givenExpandedKeys === undefined) {
				setOwnExpandedKeys(next);
			}

			latest.onExpandedChange?.(next);
		},
		[]
	);

	const toggleExpanded = useCallback(
		(key: TreeKey) => {
			setExpandedKey(key, !latestRef.current.expandedSet.has(key));
		},
		[setExpandedKey]
	);

	const toggleCheckKey = useCallback(
		(key: TreeKey) => {
			const latest = latestRef.current;

			if (!latest.checkboxes || latest.disabled || latest.loading) {
				return;
			}

			const result = toggleTreeCheck(
				latest.data,
				latest.getKey,
				latest.getChildren,
				latest.checkedKeys,
				latest.checkChildren,
				key
			);

			if (latest.givenCheckedKeys === undefined) {
				setOwnCheckedKeys(result.checkedKeys);
			}

			latest.onCheckedChange?.(result.checkedKeys, { indeterminateKeys: result.indeterminateKeys });
		},
		[]
	);

	const selectNode = useCallback(
		(key: TreeKey, node: T) => {
			const latest = latestRef.current;

			if (!latest.selectable || latest.disabled || latest.loading || latest.selectedKey === key) {
				return;
			}

			localSelectRef.current = key;
			setFocusKey(key);
			setOwnSelectedKey(key);
			latest.onSelectedKeyChange?.(key, node);
		},
		[]
	);

	const handleFocus = useCallback(
		(key: TreeKey) => {
			setFocusKey(key);
		},
		[]
	);

	const handleDoubleClick = useCallback(
		(key: TreeKey) => {
			toggleExpanded(key);
		},
		[toggleExpanded]
	);

	const handleContextMenu = useCallback(
		(node: T, event: ReactMouseEvent<HTMLDivElement>) => {
			const latest = latestRef.current;

			if (latest.disabled || latest.loading || isInDisabledFieldset(event.currentTarget)) {
				return;
			}

			const key = latest.getKey(node);

			if (latest.selectable) {
				selectNode(key, node);
			}

			latest.onItemContextMenu?.(node, event);
		},
		[selectNode]
	);

	const expandForDrag = useCallback(
		(key: TreeKey) => {
			setExpandedKey(key, true);
		},
		[setExpandedKey]
	);

	const collapseLoaded = useCallback(
		(key: TreeKey) => {
			setExpandedKey(key, false, true);
		},
		[setExpandedKey]
	);

	const getLoadRow = useCallback(
		(key: TreeKey) => {
			const row = flat.rowByKey.get(key);

			return row
				? { node: row.node, expanded: row.expanded, isMissing: row.isMissing }
				: undefined;
		},
		[flat]
	);

	const { loadingKeys, needChildren } = useLoadChildren<T>({
		getRow: getLoadRow,
		loading,
		onLoadChildren,
		onCollapse: collapseLoaded
	});

	const drag = useTreeDrag<T>({
		enabled: draggable && !disabled && !loading,
		scrollerRef,
		flat,
		getText,
		canDrop,
		onDrop,
		onExpand: expandForDrag,
		onDraggingKeyChange: setDraggingKey
	});

	const handleKeyDown = useCallback(
		(event: ReactKeyboardEvent<HTMLDivElement>) => {
			const latest = latestRef.current;

			if (latest.disabled || latest.loading) {
				return;
			}

			const target = event.target;

			if (!(target instanceof Element)) {
				return;
			}

			const item = target.closest<HTMLElement>('[data-tree-item]');

			if (!item || isTreeControl(target, item) || isInDisabledFieldset(item)) {
				return;
			}

			const keyText = item.dataset.key;
			const row = keyText === undefined ? undefined : latest.flat.rowByTextKey.get(keyText);

			if (!row) {
				return;
			}

			const command = getTreeKeyCommand(event.key, row, latest.flat, latest.checkboxes);

			if (!command) {
				return;
			}

			event.preventDefault();

			switch (command.kind) {
				case 'move': {
					const nextRow = latest.flat.rows[command.index];

					if (!nextRow) {
						return;
					}

					if (latest.selectable) {
						selectNode(nextRow.key, nextRow.node);
					}
					else {
						setFocusKey(nextRow.key);
					}

					setFocusRequest({ key: nextRow.key });
					return;
				}
				case 'expand':
				case 'collapse':
					toggleExpanded(command.key);
					return;
				case 'activate':
					if (latest.selectable) {
						selectNode(row.key, row.node);
					}

					return;
				case 'toggle-check':
					toggleCheckKey(command.key);
					return;
			}
		},
		[selectNode, toggleCheckKey, toggleExpanded]
	);

	useLayoutEffect(() => {
		latestRef.current = {
			data,
			getKey,
			getChildren,
			expandedKeys,
			expandedSet,
			givenExpandedKeys,
			onExpandedChange,
			selectable,
			selectedKey,
			onSelectedKeyChange,
			checkboxes,
			checkChildren,
			checkedKeys,
			givenCheckedKeys,
			onCheckedChange,
			disabled,
			loading,
			onItemContextMenu,
			flat
		};
	});

	useEffect(
		() => {
			if (loading) {
				return;
			}

			if (selectedKey === null) {
				missingSelectedRef.current = null;

				return;
			}

			if (flat.rowByKey.has(selectedKey) || findTreeNode(data, selectedKey, getKey, getChildren) !== null) {
				missingSelectedRef.current = null;

				return;
			}

			if (missingSelectedRef.current === selectedKey) {
				return;
			}

			if (hasChildren) {
				const stack: T[] = [...data];
				let hasMissing = false;

				while (stack.length > 0) {
					const node = stack.pop() as T;
					const children = getChildren?.(node);
					const hasLoaded = children !== undefined && children !== null && children.length > 0;

					if (!hasLoaded && hasChildren(node)) {
						hasMissing = true;
						break;
					}

					if (children) {
						for (const child of children) {
							stack.push(child);
						}
					}
				}

				if (hasMissing) {
					return;
				}
			}

			missingSelectedRef.current = selectedKey;
			setOwnSelectedKey(null);
			onSelectedKeyChange?.(null, null);
		},
		[data, flat, getChildren, getKey, hasChildren, loading, onSelectedKeyChange, selectedKey]
	);

	useEffect(
		() => {
			const previous = previousSelectedRef.current;

			previousSelectedRef.current = selectedKey;

			if (selectedKey === null) {
				pendingScrollRef.current = null;
				localSelectRef.current = null;

				return;
			}

			if (previous !== selectedKey) {
				if (localSelectRef.current === selectedKey) {
					localSelectRef.current = null;
					pendingScrollRef.current = null;

					return;
				}

				localSelectRef.current = null;
				pendingScrollRef.current = selectedKey;
			}

			if (pendingScrollRef.current !== selectedKey || loading) {
				return;
			}

			const index = flat.indexByKey.get(selectedKey);

			if (index === undefined) {
				return;
			}

			pendingScrollRef.current = null;
			virtualizer.scrollToIndex(index, { align: 'auto' });
		},
		[flat, loading, selectedKey, virtualizer]
	);

	useEffect(
		() => {
			if (!focusRequest) {
				return;
			}

			const key = focusRequest.key;
			const index = flat.indexByKey.get(key);

			if (index === undefined) {
				setFocusRequest(null);

				return;
			}

			virtualizer.scrollToIndex(index, { align: 'auto' });

			let frame = 0;
			let tries = 0;
			const focusItem = () => {
				const scroller = scrollerRef.current;

				if (scroller) {
					for (const item of scroller.querySelectorAll<HTMLElement>('[data-tree-item]')) {
						if (item.dataset.key === String(key)) {
							item.focus({ preventScroll: true });
							setFocusRequest(null);

							return true;
						}
					}
				}

				return false;
			};

			if (focusItem()) {
				return;
			}

			const retry = () => {
				if (focusItem()) {
					return;
				}

				tries += 1;

				if (tries < 60) {
					frame = window.requestAnimationFrame(retry);
				}
				else {
					setFocusRequest(null);
				}
			};

			frame = window.requestAnimationFrame(retry);

			return () => {
				window.cancelAnimationFrame(frame);
			};
		},
		[flat, focusRequest, virtualizer]
	);

	useEffect(
		() => {
			if (focusKey !== null && !flat.rowByKey.has(focusKey)) {
				setFocusKey(null);
			}
		},
		[flat, focusKey]
	);

	return (
		<div
			{...rest}
			ref={mergedRef}
			data-tree-view
			role='tree'
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledBy}
			aria-busy={loading || undefined}
			aria-disabled={disabled || undefined}
			data-loading={loading || undefined}
			data-disabled={disabled || undefined}
			data-dragging={draggingKey !== null || undefined}
			className={cn(styles.root, className)}
			style={style}
			onKeyDown={handleKeyDown}
		>
			<div className={styles.body}>
				<div
					ref={scrollerRef}
					data-tree-scroller
					className={styles.scroller}
					style={height === undefined ? undefined : { blockSize: height }}
					inert={loading || disabled}
				>
					<div
						className={styles.content}
						role='presentation'
						style={{ blockSize: virtualizer.getTotalSize() }}
					>
						{virtualItems.map((virtualItem) => {
							const row = flat.rows[virtualItem.index];

							if (!row) {
								return null;
							}

							const mark = checkState.stateByKey.get(row.key);
							const selected = selectable && selectedKey === row.key;
							const isDropTarget = drag.dropTarget !== null && drag.dropTarget.key === row.key;
							const dropPosition = isDropTarget ? drag.dropTarget?.position : undefined;
							const dropDenied = isDropTarget ? !drag.dropTarget?.allowed : false;

							return (
								<div
									key={virtualItem.key}
									ref={virtualizer.measureElement}
									data-index={virtualItem.index}
									className={styles.row}
									style={{ transform: `translateY(${String(virtualItem.start)}px)` }}
								>
									<TreeItem
										node={row.node}
										itemKey={row.key}
										level={row.level}
										hasChildren={row.hasChildren}
										isMissing={row.isMissing}
										expanded={row.expanded}
										loading={loading}
										loadingChildren={loadingKeys.has(row.key)}
										selected={selected}
										checked={mark?.checked ?? false}
										indeterminate={mark?.indeterminate ?? false}
										tabIndex={interactive && row.key === tabbableKey ? 0 : -1}
										dropPosition={dropPosition}
										dropDenied={dropDenied}
										disabled={disabled}
										selectable={selectable}
										checkboxes={checkboxes}
										siblingIndex={row.siblingIndex}
										siblingCount={row.siblingCount}
										getText={getText}
										renderItem={renderItem}
										onSelect={selectNode}
										onToggle={toggleExpanded}
										onCheck={toggleCheckKey}
										onDoubleClick={handleDoubleClick}
										onContextMenu={handleContextMenu}
										onPointerDown={drag.onPointerDown}
										onFocus={handleFocus}
										onNeedChildren={needChildren}
									/>
								</div>
							);
						})}
					</div>
					{!loading && flat.rows.length === 0 && (
						<div data-tree-empty className={styles.empty}>
							{emptyText ?? translate('noRecords')}
						</div>
					)}
				</div>
				{loading && (
					<div className={styles.veil}>
						<span role='status' aria-label={translate('loading')} className={styles.loader}/>
					</div>
				)}
			</div>
		</div>
	);
}
