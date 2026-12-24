import styles from './group-lines.module.scss';

import { useCallback, useMemo, useState } from 'react';

import { waitForTouchMove } from '#internal/wait-for-touch-move';

import { type GridQuery, type GridSort, SortDirection } from '../query/query';
import type { GridColumn } from '../table/column';
import type { GridFeature } from '../table/feature';
import { GridLine, type GridLines } from '../table/grid-line';

import type { GridTotals } from './grid-totals';
import { createGroups, getGroupColumns, type GridGroup, indentPrefix } from './group';
import { GroupActions } from './group-actions';
import { GroupBar } from './group-bar';
import { GroupFooter } from './group-footer';
import { GroupGhost } from './group-ghost';
import { GroupHeader } from './group-header';
import { GroupMenu } from './group-menu';
import { useGroupDrag } from './use-group-drag';

/** Что о группе знает сервер. */
export interface GridGroupInfo {
	/**
	 * Строк в группе на всех страницах.
	 * @default число загруженных строк
	 */
	count?: number | undefined;
	/** Без них у группы нет строки итогов. */
	totals?: GridTotals | undefined;
}

export interface GridGroupingOptions<T, Q extends GridQuery> {
	query: Q;
	onQueryChange: (query: Q) => void;
	/** Держите в `useCallback`: новая функция заново собирает все группы. */
	getGroupInfo?: ((group: GridGroup<T>) => GridGroupInfo | undefined) | undefined;
	/** Группы меняются не сразу, а по кнопке «Применить». */
	manual?: boolean | undefined;
}

interface GroupDraft {
	groups: readonly GridSort[];
	/** Группы страницы, которые изменяли. */
	appliedKey: string;
}

const noGroups: readonly GridSort[] = [];
const indentWidth = 27;

const isSameGroups = (first: readonly GridSort[], second: readonly GridSort[]) => JSON.stringify(first) === JSON.stringify(second);

/** Группы строк, их итоги и полоса группировки. Порядок строк меняет сервер. */
export function useGridGrouping<T, Q extends GridQuery = GridQuery>({
	query,
	onQueryChange,
	getGroupInfo,
	manual = false
}: GridGroupingOptions<T, Q>): GridFeature<T> {
	const applied = query.groups ?? noGroups;
	/** Изменения, которые ждут кнопки «Применить». */
	const [draft, setDraft] = useState<GroupDraft | null>(null);
	const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
	const appliedKey = JSON.stringify(applied);
	const groups = manual && draft ? draft.groups : applied;
	/** Имена колонок одной строкой: массив страница может собирать заново при каждой отрисовке. */
	const path = JSON.stringify(applied.map(({ columnId }) => columnId));
	const groupIds = useMemo(() => JSON.parse(path) as string[], [path]);

	const apply = (next: readonly GridSort[]) => {
		onQueryChange({ ...query, groups: next, page: 1 });
	};
	const change = manual
		? (next: readonly GridSort[]) => {
			setDraft({ groups: next, appliedKey });
		}
		: apply;

	const { barRef, ghostRef, drag, start } = useGroupDrag((columnId, index) => {
		const known = groups.findIndex((group) => group.columnId === columnId);
		const next = groups.filter((group) => group.columnId !== columnId);

		next.splice(known >= 0 && known < index ? index - 1 : index, 0, groups[known] ?? { columnId, direction: SortDirection.Asc });

		if (!isSameGroups(next, groups)) {
			change(next);
		}
	});

	// изменения применили, или группы сменила сама страница: ждать больше нечего
	if (draft && draft.appliedKey !== appliedKey) {
		setDraft(null);
	}

	return {
		columns: useCallback(
			(given: ReadonlyArray<GridColumn<T>>) => {
				const grouped = getGroupColumns(groupIds, given);

				return grouped.length
					? [
						...grouped.map((_, level): GridColumn<T> => ({
							id: `${indentPrefix}${String(level)}`,
							width: indentWidth,
							stretch: false,
							resizable: false,
							sortable: false,
							menu: false,
							// вместе с отступами на своём месте остаются и заголовки групп
							pinned: true,
							pinEdge: false,
							cell: () => null,
							cellClassName: styles.indent
						})),
						...given
					]
					: given;
			},
			[groupIds]
		),
		lines: useCallback(
			(rows: GridLines<T>, given: ReadonlyArray<GridColumn<T>>) => {
				const grouped = getGroupColumns(groupIds, given);

				if (!grouped.length) {
					return rows;
				}

				const getGroupLines = (group: GridGroup<T>): GridLines<T> => {
					const { count = group.rows.length, totals } = getGroupInfo?.(group) ?? {};
					const isCollapsed = collapsed.has(group.key);
					const content = group.groups.length ? group.groups.flatMap(getGroupLines) : group.rows;

					return [
						new GridLine<T>(group.key, (shown) => (
							<GroupHeader
								group={group}
								columns={shown}
								isCollapsed={isCollapsed}
								count={count}
								onToggle={() => {
									setCollapsed((previous) => {
										const next = new Set(previous);

										if (!next.delete(group.key)) {
											next.add(group.key);
										}

										return next;
									});
								}}
							/>
						)),
						...isCollapsed ? [] : content,
						...totals
							? [new GridLine<T>(
								`${group.key} total`,
								(shown) => <GroupFooter columns={shown} level={group.level} totals={totals}/>
							)]
							: []
					];
				};

				return createGroups(rows.filter((row): row is T => !(row instanceof GridLine)), grouped).flatMap(getGroupLines);
			},
			[groupIds, collapsed, getGroupInfo]
		),
		getHeadProps: ({ id, title, groupValue }) => groupValue
			? {
				'ref': waitForTouchMove,
				'data-draggable': true,
				onPointerDown: (event) => {
					start(event, id, title);
				}
			}
			: {},
		renderMenu: ({ id, groupValue }) => {
			const rest = groups.filter(({ columnId }) => columnId !== id);
			const isGrouped = rest.length < groups.length;

			return groupValue && (
				<GroupMenu
					isGrouped={isGrouped}
					onToggle={() => {
						change(isGrouped ? rest : [...groups, { columnId: id, direction: SortDirection.Asc }]);
					}}
				/>
			);
		},
		renderTop: (all, rows) => (
			<>
				<GroupBar
					ref={barRef}
					groups={groups.filter(({ columnId }) => all.some(({ id }) => id === columnId))}
					columns={all}
					dropIndex={drag && drag.index}
					onDragStart={start}
					onGroupsChange={change}
					onApply={manual
						? () => {
							apply(groups);
						}
						: undefined}
					isChanged={!isSameGroups(groups, applied)}
				>
					<GroupActions
						rows={rows}
						columns={all}
						groupIds={groupIds}
						collapsed={collapsed}
						onCollapsedChange={setCollapsed}
					/>
				</GroupBar>
				{drag && <GroupGhost ref={ghostRef} drag={drag}/>}
			</>
		)
	};
}
