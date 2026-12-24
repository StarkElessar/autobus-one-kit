import type { ReactNode } from 'react';

import type { GridColumnsState } from '../columns/columns-state';
import { useGridColumns } from '../columns/use-grid-columns';
import type { GridTotals } from '../groups/grid-totals';
import { type GridGroupingOptions, useGridGrouping } from '../groups/use-grid-grouping';
import { useGridTotals } from '../groups/use-grid-totals';
import { useGridColumnMenu } from '../menu/use-grid-column-menu';
import { GridPager, type GridPagerProps } from '../query/grid-pager';
import type { GridQuery } from '../query/query';
import { useGridSorting } from '../query/use-grid-sorting';
import { useGridRowMenu } from '../rows/use-grid-row-menu';
import { useGridSelection } from '../rows/use-grid-selection';
import type { RowKey } from '../table/column';
import type { GridFeature } from '../table/feature';
import { Grid, type GridProps } from '../table/grid';

import type { DataColumn, DataColumnsOptions } from './data-column';
import { useDataColumns } from './use-data-columns';

interface WithQuery<T, Q extends GridQuery>
	extends Pick<GridPagerProps<Q>, 'query' | 'onQueryChange' | 'total' | 'pageSizes' | 'maxPageButtons' | 'onRefresh'>,
	Pick<GridGroupingOptions<T, Q>, 'getGroupInfo'> {
	/** `false`: без подвала, строки загружены все сразу. @default true */
	pager?: boolean | undefined;
	/** `false`: без полосы группировки. @default true */
	groupable?: boolean | undefined;
	/** Группы меняются не сразу, а по кнопке «Применить». */
	manualGroups?: boolean | undefined;
}

type WithoutQuery<T> = { [K in keyof WithQuery<T, GridQuery>]?: undefined };

interface BaseProps<T> extends Omit<GridProps<T>, 'columns' | 'scrollKey' | 'bottom'>, DataColumnsOptions {
	/** Держите вне компонента или в `useMemo`: новый массив перерисовывает все видимые строки. */
	columns: ReadonlyArray<DataColumn<T>>;
	/** Общие итоги колонок с `total`. `null`: итогов нет, строка под них стоит пустой. Пустой объект прежние итоги не стирает. */
	totals?: GridTotals | null | undefined;
	/** Порядок, видимость, закрепление и ширина колонок. */
	columnsState?: GridColumnsState | undefined;
	defaultColumnsState?: GridColumnsState | undefined;
	onColumnsStateChange?: ((state: GridColumnsState) => void) | undefined;
	/** Можно отметить много строк. @default false */
	massSelection?: boolean | undefined;
	/** Отмеченное помнится между страницами. Вместе с `massSelection`. @default false */
	keepSelection?: boolean | undefined;
	selectedKeys?: readonly RowKey[] | undefined;
	onSelectedKeysChange?: ((keys: readonly RowKey[]) => void) | undefined;
	/** Меню строки по правой кнопке: пункты `Menu.Item`. */
	rowMenu?: ((row: T) => ReactNode) | undefined;
	/** Что ещё нужно странице: правка, перетаскивание строк. */
	features?: ReadonlyArray<GridFeature<T>> | undefined;
}

/** Без `query` нет сортировки, групп и страниц. */
export type DataGridProps<T, Q extends GridQuery = GridQuery> = BaseProps<T> & (WithQuery<T, Q> | WithoutQuery<T>);

const noQuery: GridQuery = { page: 1, pageSize: 1 };
const noItems = () => null;
const ignore = () => undefined;

/** Таблица обычной страницы: колонки описаны типами, остальное уже подключено. */
export function DataGrid<T, Q extends GridQuery = GridQuery>({
	columns: givenColumns,
	empty,
	typeDefaults,
	sanitizeHtml,
	rows,
	getRowKey,
	loading,
	query,
	onQueryChange = ignore,
	total,
	pageSizes,
	maxPageButtons,
	onRefresh,
	pager = true,
	groupable = true,
	manualGroups,
	getGroupInfo,
	totals,
	columnsState,
	defaultColumnsState,
	onColumnsStateChange,
	massSelection,
	keepSelection,
	selectedKeys,
	onSelectedKeysChange,
	rowMenu,
	features = [],
	...rest
}: DataGridProps<T, Q>) {
	const queryProps = { query: query ?? noQuery as Q, onQueryChange };
	const columns = useDataColumns(givenColumns, { empty, typeDefaults, sanitizeHtml });
	const gridColumns = useGridColumns<T>({ state: columnsState, defaultState: defaultColumnsState, onStateChange: onColumnsStateChange });
	const sorting = useGridSorting<T, Q>(queryProps);
	const grouping = useGridGrouping<T, Q>({ ...queryProps, getGroupInfo, manual: manualGroups });
	const gridTotals = useGridTotals<T>(totals);
	const selection = useGridSelection<T>({
		getRowKey,
		selectedKeys,
		onSelectedKeysChange,
		multiple: massSelection,
		keep: keepSelection
	});
	const menuOfRow = useGridRowMenu<T>({ getRowKey, items: rowMenu ?? noItems });
	const querying = query ? [sorting, ...groupable ? [grouping] : []] : [];
	const columnMenu = useGridColumnMenu([...querying, gridColumns]);

	return (
		<Grid
			{...rest}
			columns={columns}
			rows={rows}
			getRowKey={getRowKey}
			loading={loading}
			features={[
				gridColumns,
				...querying,
				...totals === undefined ? [] : [gridTotals],
				selection,
				...rowMenu ? [menuOfRow] : [],
				columnMenu,
				...features
			]}
			scrollKey={JSON.stringify(query)}
			bottom={query && pager && (
				<GridPager
					{...queryProps}
					total={total}
					loading={loading}
					pageSizes={pageSizes}
					maxPageButtons={maxPageButtons}
					onRefresh={onRefresh}
				/>
			)}
		/>
	);
}
