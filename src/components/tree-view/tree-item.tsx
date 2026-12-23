import styles from './tree-view.module.scss';

import {
	type CSSProperties,
	memo,
	type MouseEvent as ReactMouseEvent,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
	useEffect,
	useRef
} from 'react';

import { Checkbox } from '#components/checkbox';
import { Icon } from '#components/icon';
import { caretAltDownIcon, caretAltRightIcon } from '#icons';
import { BranchLoader } from '#internal';
import { FieldContext } from '#internal/field-context';

import { isInDisabledFieldset } from './is-in-disabled-fieldset';
import { isTreeControl } from './is-tree-control';
import type { TreeDropPosition, TreeItemState, TreeKey } from './tree-types';

export interface TreeItemProps<T> {
	node: T;
	itemKey: TreeKey;
	level: number;
	hasChildren: boolean;
	isMissing: boolean;
	expanded: boolean;
	loading: boolean;
	loadingChildren: boolean;
	selected: boolean;
	checked: boolean;
	indeterminate: boolean;
	tabIndex: number;
	dropPosition: TreeDropPosition | undefined;
	dropDenied: boolean;
	disabled: boolean;
	selectable: boolean;
	checkboxes: boolean;
	siblingIndex: number;
	siblingCount: number;
	getText: (node: T) => string;
	renderItem?: ((node: T, state: TreeItemState) => ReactNode) | undefined;
	onSelect: (key: TreeKey, node: T) => void;
	onToggle: (key: TreeKey) => void;
	onCheck: (key: TreeKey) => void;
	onDoubleClick: (key: TreeKey) => void;
	onContextMenu: (node: T, event: ReactMouseEvent<HTMLDivElement>) => void;
	onPointerDown: (key: TreeKey, event: ReactPointerEvent<HTMLDivElement>) => void;
	onFocus: (key: TreeKey) => void;
	onNeedChildren: (key: TreeKey) => void;
}

function TreeItemBase<T>({
	node,
	itemKey,
	level,
	hasChildren,
	isMissing,
	expanded,
	loading,
	loadingChildren,
	selected,
	checked,
	indeterminate,
	tabIndex,
	dropPosition,
	dropDenied,
	disabled,
	selectable,
	checkboxes,
	siblingIndex,
	siblingCount,
	getText,
	renderItem,
	onSelect,
	onToggle,
	onCheck,
	onDoubleClick,
	onContextMenu,
	onPointerDown,
	onFocus,
	onNeedChildren
}: TreeItemProps<T>) {
	const inputRef = useRef<HTMLInputElement>(null);
	const needsChildren = expanded && isMissing && !loading && !loadingChildren;
	const showLoader = expanded && loadingChildren;
	const state: TreeItemState = {
		level,
		hasChildren,
		expanded,
		selected,
		checked,
		indeterminate
	};

	const handleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
		if (
			event.defaultPrevented
			|| isTreeControl(event.target, event.currentTarget)
			|| isInDisabledFieldset(event.currentTarget)
		) {
			return;
		}

		onSelect(itemKey, node);
	};

	const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
		if (
			event.defaultPrevented
			|| !hasChildren
			|| isTreeControl(event.target, event.currentTarget)
			|| isInDisabledFieldset(event.currentTarget)
		) {
			return;
		}

		event.preventDefault();
		onDoubleClick(itemKey);
	};

	useEffect(
		() => {
			if (inputRef.current) {
				inputRef.current.indeterminate = indeterminate;
			}
		},
		[indeterminate]
	);

	useEffect(
		() => {
			if (needsChildren) {
				onNeedChildren(itemKey);
			}
		},
		[needsChildren, onNeedChildren, itemKey]
	);

	return (
		<div
			data-tree-item
			data-key={String(itemKey)}
			role='treeitem'
			aria-level={level + 1}
			aria-setsize={siblingCount}
			aria-posinset={siblingIndex + 1}
			aria-expanded={hasChildren ? expanded : undefined}
			aria-selected={selectable ? selected : undefined}
			aria-checked={checkboxes ? indeterminate ? 'mixed' : checked ? 'true' : 'false' : undefined}
			aria-busy={showLoader || undefined}
			aria-disabled={disabled || undefined}
			data-selected={selected || undefined}
			data-drop-position={dropPosition}
			data-drop-denied={dropDenied || undefined}
			tabIndex={tabIndex}
			className={styles.item}
			style={{ '--tree-level': level } as CSSProperties}
			onClick={handleClick}
			onDoubleClick={handleDoubleClick}
			onContextMenu={(event) => {
				onContextMenu(node, event);
			}}
			onPointerDown={(event) => {
				onPointerDown(itemKey, event);
			}}
			onFocus={() => {
				onFocus(itemKey);
			}}
		>
			{hasChildren
				? (
					// Без tabIndex: клик по стрелке переводит фокус на строку, и клавиши продолжают работать
					<span
						data-tree-toggle
						className={styles.toggle}
						onClick={(event) => {
							event.stopPropagation();

							if (!isInDisabledFieldset(event.currentTarget)) {
								onToggle(itemKey);
							}
						}}
					>
						{showLoader ? <BranchLoader/> : <Icon icon={expanded ? caretAltDownIcon : caretAltRightIcon}/>}
					</span>
				)
				: <span className={styles.togglePlaceholder}/>}
			{checkboxes && (
				// Флажок часть дерева, а не контрол поля: ошибку Field он не снимает
				<FieldContext value={null}>
					<Checkbox
						ref={inputRef}
						className={styles.checkbox}
						data-tree-checkbox
						aria-label={getText(node)}
						checked={checked}
						disabled={disabled}
						tabIndex={-1}
						onChange={(event) => {
							onCheck(itemKey);
							event.currentTarget.closest<HTMLElement>('[data-tree-item]')?.focus();
						}}
					/>
				</FieldContext>
			)}
			<span data-tree-text className={styles.text}>
				{renderItem ? renderItem(node, state) : getText(node)}
			</span>
		</div>
	);
}

/** Строка дерева отдельным memo-компонентом: прокрутка не перерисовывает уже видимые строки. */
export const TreeItem = memo(TreeItemBase) as typeof TreeItemBase;
