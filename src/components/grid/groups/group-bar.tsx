import styles from './group-bar.module.scss';

import type { PointerEvent, ReactNode, Ref } from 'react';

import { Button } from '#components/button';
import { Icon } from '#components/icon';
import { sortAscSmallIcon, sortDescSmallIcon, xCircleIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';
import { waitForTouchMove } from '#internal/wait-for-touch-move';

import { type GridSort, SortDirection } from '../query/query';
import type { GridColumn } from '../table/column';
import { TopBar } from '../table/top-bar';

interface GroupBarProps<T> {
	ref: Ref<HTMLDivElement>;
	groups: readonly GridSort[];
	columns: ReadonlyArray<GridColumn<T>>;
	/** Куда встанет колонка, которую сейчас тащат. */
	dropIndex: number | null;
	onDragStart: (event: PointerEvent, columnId: string, title: ReactNode) => void;
	onGroupsChange: (groups: readonly GridSort[]) => void;
	/** Есть только там, где группы меняет кнопка «Применить». */
	onApply: (() => void) | undefined;
	/** Изменения ещё не применены. */
	isChanged: boolean;
	/** Справа: кнопки уровней. */
	children: ReactNode;
}

/** Полоса над таблицей: по чему сгруппировано. */
export function GroupBar<T>({
	ref,
	groups,
	columns,
	dropIndex,
	onDragStart,
	onGroupsChange,
	onApply,
	isChanged,
	children
}: GroupBarProps<T>) {
	const translate = useTranslate();

	const renderGroup = ({ columnId, direction }: GridSort, index: number) => {
		const title = columns.find(({ id }) => id === columnId)?.title;
		const isAsc = direction === SortDirection.Asc;

		return (
			<span
				key={columnId}
				ref={waitForTouchMove}
				data-group={columnId}
				data-drop={dropIndex === index || undefined}
				className={styles.group}
				onPointerDown={(event) => {
					onDragStart(event, columnId, title);
				}}
			>
				<button
					type='button'
					aria-description={translate(isAsc ? 'ascending' : 'descending')}
					className={styles.order}
					onClick={() => {
						onGroupsChange(groups.map((group) => group.columnId === columnId
							? { columnId, direction: isAsc ? SortDirection.Desc : SortDirection.Asc }
							: group));
					}}
				>
					<Icon icon={isAsc ? sortAscSmallIcon : sortDescSmallIcon}/>
					{title}
				</button>
				<button
					type='button'
					aria-label={translate('remove', { name: typeof title === 'string' ? title : columnId })}
					className={styles.remove}
					onClick={() => {
						onGroupsChange(groups.filter((group) => group.columnId !== columnId));
					}}
				>
					<Icon icon={xCircleIcon}/>
				</button>
			</span>
		);
	};

	return (
		<TopBar ref={ref} aria-label={translate('grouping')}>
			<div className={styles.groups}>
				{groups.map(renderGroup)}
				<span data-drop={dropIndex === groups.length || undefined} className={styles.end}>
					{!groups.length && translate('dragToGroup')}
				</span>
			</div>
			{onApply && <Button disabled={!isChanged} onClick={onApply}>{translate('apply')}</Button>}
			{children}
		</TopBar>
	);
}
