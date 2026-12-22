import { useMemo } from 'react';

import { useTranslate } from '#internal/kit-context';

import type { GridColumn } from '../table/column';
import { LevelAction } from '../table/level-action';
import { LevelButtons } from '../table/level-buttons';

import { createGroups, getActionGroups, getGroupColumns } from './group';

interface GroupActionsProps<T> {
	rows: readonly T[];
	columns: ReadonlyArray<GridColumn<T>>;
	/** Колонки, по которым строки уже собраны. */
	groupIds: readonly string[];
	collapsed: ReadonlySet<string>;
	onCollapsedChange: (collapsed: ReadonlySet<string>) => void;
}

const actions = [
	{ action: LevelAction.CollapseLevel, message: 'collapseLevel' },
	{ action: LevelAction.CollapseAll, message: 'collapseAll' },
	{ action: LevelAction.ExpandLevel, message: 'expandLevel' },
	{ action: LevelAction.ExpandAll, message: 'expandAll' }
] as const;

/** Кнопки, которые сворачивают и раскрывают сразу много групп. */
export function GroupActions<T>({
	rows,
	columns,
	groupIds,
	collapsed,
	onCollapsedChange
}: GroupActionsProps<T>) {
	const translate = useTranslate();
	const groups = useMemo(() => createGroups(rows, getGroupColumns(groupIds, columns)), [rows, columns, groupIds]);

	return (
		<LevelButtons
			buttons={actions.map(({ action, message }) => {
				const keys = new Set(getActionGroups(action, groups, collapsed).map(({ key }) => key));
				const isCollapsing = action === LevelAction.CollapseAll || action === LevelAction.CollapseLevel;

				return {
					action,
					label: translate(message),
					onClick: keys.size
						? () => {
							onCollapsedChange(new Set(isCollapsing
								? [...collapsed, ...keys]
								: [...collapsed].filter((key) => !keys.has(key))));
						}
						: undefined
				};
			})}
		/>
	);
}
