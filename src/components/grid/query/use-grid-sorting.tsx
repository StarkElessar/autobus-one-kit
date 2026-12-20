import type { GridFeature } from '../table/feature';

import { type GridQuery, type GridSort, SortDirection, toggleSort } from './query';
import { SortButton } from './sort-button';
import { SortMenu } from './sort-menu';

export interface GridSortingOptions<Q extends GridQuery> {
	query: Q;
	onQueryChange: (query: Q) => void;
}

/** Сортировка кликом по шапке. Порядок строк меняет сервер. */
export function useGridSorting<T, Q extends GridQuery = GridQuery>({ query, onQueryChange }: GridSortingOptions<Q>): GridFeature<T> {
	const { sort } = query;
	const change = (next: GridSort | null) => {
		onQueryChange({ ...query, sort: next, page: 1 });
	};
	const getDirection = (columnId: string) => sort?.columnId === columnId ? sort.direction : undefined;

	return {
		getHeadProps: ({ id }) => {
			const direction = getDirection(id);

			return { 'aria-sort': direction && (direction === SortDirection.Asc ? 'ascending' : 'descending') };
		},
		renderTitle: ({ id, sortable = true }, title) => sortable
			? (
				<SortButton
					direction={getDirection(id)}
					onClick={() => {
						change(toggleSort(sort, id));
					}}
				>
					{title}
				</SortButton>
			)
			: title,
		renderMenu: ({ id, sortable = true }) => sortable && (
			<SortMenu
				direction={getDirection(id)}
				onChange={(direction) => {
					change(direction && { columnId: id, direction });
				}}
			/>
		)
	};
}
