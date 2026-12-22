import { useMemo } from 'react';

import { useTranslate } from '#internal/kit-context';

import { LevelAction } from '../grid/table/level-action';
import { type LevelButton, LevelButtons } from '../grid/table/level-buttons';
import { TopBar } from '../grid/table/top-bar';
import type { TreeKey } from '../tree-view';
import { getTreeExpandActions } from '../tree-view/tree-expand-actions';

interface TreeListBarProps<T> {
	roots: readonly T[];
	getKey: (row: T) => TreeKey;
	getChildren: (row: T) => readonly T[] | undefined;
	expandedKeys: readonly TreeKey[];
	onExpandedChange: (keys: readonly TreeKey[]) => void;
}

/** Полоса над таблицей-деревом: кнопки уровней там же, где у групп грида. */
export function TreeListBar<T>({
	roots,
	getKey,
	getChildren,
	expandedKeys,
	onExpandedChange
}: TreeListBarProps<T>) {
	const translate = useTranslate();
	const actions = useMemo(
		() => getTreeExpandActions(roots, getKey, getChildren, expandedKeys),
		[roots, getKey, getChildren, expandedKeys]
	);

	const createButton = (action: LevelAction, label: string, next: readonly TreeKey[] | null): LevelButton => ({
		action,
		label,
		onClick: next
			? () => {
				onExpandedChange(next);
			}
			: undefined
	});

	return (
		<TopBar aria-label={translate('treeLevels')}>
			<LevelButtons
				buttons={[
					createButton(LevelAction.CollapseLevel, translate('treeCollapseLevel'), actions.collapseLevel),
					createButton(LevelAction.CollapseAll, translate('treeCollapseAll'), actions.collapseAll),
					createButton(LevelAction.ExpandLevel, translate('treeExpandLevel'), actions.expandLevel),
					createButton(LevelAction.ExpandAll, translate('treeExpandAll'), actions.expandAll)
				]}
			/>
		</TopBar>
	);
}
