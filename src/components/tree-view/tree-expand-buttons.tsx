import styles from './tree-expand-buttons.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useMemo } from 'react';

import { Button } from '#components/button';
import { useTranslate } from '#internal/kit-context';

import { LevelAction, levelIcons } from '../grid/table/level-action';

import { getTreeExpandActions } from './tree-expand-actions';
import type { TreeKey } from './tree-types';

export interface TreeExpandButtonsProps<T> extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
	data: readonly T[];
	getKey: (node: T) => TreeKey;
	getChildren: (node: T) => readonly T[] | null | undefined;
	expandedKeys: readonly TreeKey[];
	onExpandedChange: (keys: readonly TreeKey[]) => void;
	hasChildren?: ((node: T) => boolean) | undefined;
	disabled?: boolean | undefined;
}

/** Четыре кнопки раскрытия для любого дерева: уровень, всё, уровень, всё. */
export function TreeExpandButtons<T>({
	data,
	getKey,
	getChildren,
	expandedKeys,
	onExpandedChange,
	hasChildren,
	disabled = false,
	className,
	...rest
}: TreeExpandButtonsProps<T>) {
	const translate = useTranslate();
	const actions = useMemo(
		() => getTreeExpandActions(data, getKey, getChildren, expandedKeys, hasChildren),
		[data, getKey, getChildren, expandedKeys, hasChildren]
	);
	const buttons = [
		{
			action: LevelAction.CollapseLevel,
			message: 'treeCollapseLevel' as const,
			next: actions.collapseLevel
		},
		{
			action: LevelAction.CollapseAll,
			message: 'treeCollapseAll' as const,
			next: actions.collapseAll
		},
		{
			action: LevelAction.ExpandLevel,
			message: 'treeExpandLevel' as const,
			next: actions.expandLevel
		},
		{
			action: LevelAction.ExpandAll,
			message: 'treeExpandAll' as const,
			next: actions.expandAll
		}
	];

	return (
		<div {...rest} role='group' className={cn(styles.root, className)}>
			{buttons.map(({ action, message, next }) => {
				const label = translate(message);

				return (
					<Button
						key={action}
						className={styles.button}
						icon={levelIcons[action]}
						aria-label={label}
						title={label}
						data-tree-expand={action}
						disabled={disabled || next === null}
						onClick={() => {
							if (next !== null) {
								onExpandedChange(next);
							}
						}}
					/>
				);
			})}
		</div>
	);
}
