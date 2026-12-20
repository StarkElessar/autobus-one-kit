import styles from './group-bar.module.scss';

import { useMemo } from 'react';

import { Tooltip } from '#components/tooltip';
import { chevronDoubleDownIcon, chevronDoubleUpIcon, chevronDownIcon, chevronUpIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';

import { BarButton } from '../table/bar-button';
import type { GridColumn } from '../table/column';

import { createGroups, getActionGroups, getGroupColumns, LevelAction } from './group';

interface GroupActionsProps<T> {
	rows: readonly T[];
	columns: ReadonlyArray<GridColumn<T>>;
	/** Колонки, по которым строки уже собраны. */
	groupIds: readonly string[];
	collapsed: ReadonlySet<string>;
	onCollapsedChange: (collapsed: ReadonlySet<string>) => void;
}

const actions = [
	{ action: LevelAction.CollapseLevel, icon: chevronUpIcon, message: 'collapseLevel' },
	{ action: LevelAction.CollapseAll, icon: chevronDoubleUpIcon, message: 'collapseAll' },
	{ action: LevelAction.ExpandLevel, icon: chevronDownIcon, message: 'expandLevel' },
	{ action: LevelAction.ExpandAll, icon: chevronDoubleDownIcon, message: 'expandAll' }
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
		<div className={styles.actions}>
			{actions.map(({ action, icon, message }) => {
				const keys = new Set(getActionGroups(action, groups, collapsed).map(({ key }) => key));
				const isCollapsing = action === LevelAction.CollapseAll || action === LevelAction.CollapseLevel;

				return (
					<Tooltip key={action} content={translate(message)}>
						<BarButton
							aria-label={translate(message)}
							icon={icon}
							isDisabled={!keys.size}
							onClick={() => {
								onCollapsedChange(new Set(isCollapsing
									? [...collapsed, ...keys]
									: [...collapsed].filter((key) => !keys.has(key))));
							}}
						/>
					</Tooltip>
				);
			})}
		</div>
	);
}
