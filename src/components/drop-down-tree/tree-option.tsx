import styles from './drop-down-tree.module.scss';

import { type ReactNode, useEffect } from 'react';

import { Icon } from '#components/icon';
import { caretAltDownIcon, caretAltRightIcon } from '#icons';
import { BranchLoader } from '#internal';
import type { ListEntry, ListId } from '#internal/list';

import type { TreeKey } from '../tree-view';

interface TreeOptionProps<T> {
	entry: ListEntry<T>;
	multiple: boolean;
	renderItem?: ((node: T) => ReactNode) | undefined;
	onToggle: (key: ListId) => void;
	onNeedChildren: (key: TreeKey) => void;
}

/** Содержимое строки дерева в списке: отступ уровня, стрелка или её место, флажок и текст. */
export function TreeOption<T>({
	entry,
	multiple,
	renderItem,
	onToggle,
	onNeedChildren
}: TreeOptionProps<T>) {
	const info = entry.tree;
	const hasChildren = info?.hasChildren ?? false;
	const expanded = info?.expanded ?? false;
	const isMissing = info?.isMissing ?? false;
	const isLoading = info?.isLoading ?? false;
	const level = info?.level ?? 0;
	const needsChildren = expanded && isMissing && !isLoading;

	useEffect(
		() => {
			if (needsChildren) {
				onNeedChildren(entry.id);
			}
		},
		[needsChildren, onNeedChildren, entry.id]
	);

	return (
		<span
			className={styles.option}
			style={{ paddingInlineStart: `min(var(--autobus-tree-indent) * ${String(level)}, var(--autobus-tree-max-indent))` }}
		>
			{hasChildren
				? (
					<span
						data-tree-toggle
						aria-hidden='true'
						className={styles.toggle}
						onClick={(event) => {
							event.stopPropagation();
							onToggle(entry.id);
						}}
					>
						{isLoading ? <BranchLoader/> : <Icon icon={expanded ? caretAltDownIcon : caretAltRightIcon}/>}
					</span>
				)
				: <span data-tree-toggle-space aria-hidden='true' className={styles.toggleSpace}/>}
			{multiple && (
				<span
					data-tree-check
					data-state={info?.check ?? 'false'}
					aria-hidden='true'
					className={styles.check}
				/>
			)}
			<span data-tree-text className={styles.text}>
				{entry.item !== null && renderItem ? renderItem(entry.item) : entry.text}
			</span>
		</span>
	);
}
