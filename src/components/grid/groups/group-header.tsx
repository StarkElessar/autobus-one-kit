import styles from './group-lines.module.scss';

import type { ReactNode } from 'react';

import { chevronDownIcon, chevronRightIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';

import { BarButton } from '../table/bar-button';
import type { GridColumn } from '../table/column';
import { GridCell } from '../table/grid-cell';
import { getStartVar } from '../table/layout';

import type { GridGroup } from './group';
import { GroupIndent } from './group-indent';

interface GroupHeaderProps<T> {
	group: GridGroup<T>;
	columns: ReadonlyArray<GridColumn<T>>;
	isCollapsed: boolean;
	count: number;
	onToggle: () => void;
}

const getTitle = <T,>({ column: { groupTitle, cell }, rows: [row] }: GridGroup<T>): ReactNode =>
	row === undefined ? null : (groupTitle ?? cell)(row);

/** Ячейки заголовка группы. */
export function GroupHeader<T>({
	group,
	columns,
	isCollapsed,
	count,
	onToggle
}: GroupHeaderProps<T>) {
	const translate = useTranslate();
	const { level } = group;

	return (
		<>
			<GroupIndent columns={columns} count={level}/>
			<GridCell columns={columns} index={level} colSpan={columns.length - level} className={styles.header}>
				<div className={styles.title} style={{ insetInlineStart: `var(${getStartVar(level)})` }}>
					<BarButton
						aria-expanded={!isCollapsed}
						aria-label={translate(isCollapsed ? 'expandGroup' : 'collapseGroup')}
						className={styles.toggle}
						icon={isCollapsed ? chevronRightIcon : chevronDownIcon}
						onClick={onToggle}
					/>
					<span>
						{getTitle(group)}
						{' '}
						{translate('groupSize', { count })}
					</span>
				</div>
			</GridCell>
		</>
	);
}
