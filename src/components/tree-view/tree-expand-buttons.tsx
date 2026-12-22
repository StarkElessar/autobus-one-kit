import styles from './tree-expand-buttons.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useMemo } from 'react';

import { Button } from '#components/button';
import {
	arrowDownIcon,
	arrowUpIcon,
	chevronDoubleDownIcon,
	chevronDoubleUpIcon
} from '#icons';
import { useTranslate } from '#internal/kit-context';

import { getTreeExpandActions } from './tree-expand-actions';
import type { TreeKey } from './tree-types';

export interface TreeExpandButtonsProps<T> extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
	data: readonly T[];
	getKey: (node: T) => TreeKey;
	getChildren: (node: T) => readonly T[] | null | undefined;
	expandedKeys: readonly TreeKey[];
	onExpandedChange: (keys: readonly TreeKey[]) => void;
	disabled?: boolean | undefined;
}

/** Четыре кнопки раскрытия для любого дерева: уровень, всё, уровень, всё. */
export function TreeExpandButtons<T>({
	data,
	getKey,
	getChildren,
	expandedKeys,
	onExpandedChange,
	disabled = false,
	className,
	...rest
}: TreeExpandButtonsProps<T>) {
	const translate = useTranslate();
	const actions = useMemo(
		() => getTreeExpandActions(data, getKey, getChildren, expandedKeys),
		[data, getKey, getChildren, expandedKeys]
	);
	const buttons = [
		{
			action: 'collapse-level',
			icon: arrowUpIcon,
			message: 'treeCollapseLevel' as const,
			next: actions.collapseLevel
		},
		{
			action: 'collapse-all',
			icon: chevronDoubleUpIcon,
			message: 'treeCollapseAll' as const,
			next: actions.collapseAll
		},
		{
			action: 'expand-level',
			icon: arrowDownIcon,
			message: 'treeExpandLevel' as const,
			next: actions.expandLevel
		},
		{
			action: 'expand-all',
			icon: chevronDoubleDownIcon,
			message: 'treeExpandAll' as const,
			next: actions.expandAll
		}
	];

	return (
		<div {...rest} role='group' className={cn(styles.root, className)}>
			{buttons.map(({ action, icon, message, next }) => {
				const label = translate(message);

				return (
					<Button
						key={action}
						className={styles.button}
						icon={icon}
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
