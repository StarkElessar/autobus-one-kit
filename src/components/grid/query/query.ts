import type { GridColumn } from '../table/column';

export const SortDirection = {
	Asc: 'asc',
	Desc: 'desc'
} as const;

export type SortDirection = typeof SortDirection[keyof typeof SortDirection];

export interface GridSort {
	columnId: string;
	direction: SortDirection;
}

/** По чему страница приложения запрашивает данные. */
export interface GridQuery {
	/** Номер страницы, начиная с 1. */
	page: number;
	pageSize: number;
	/** `null`: сортировку сняли. */
	sort?: GridSort | null | undefined;
	/** Колонки, по которым строки собраны в группы, начиная с верхнего уровня. */
	groups?: readonly GridSort[] | undefined;
}

/** Следующая сортировка по клику: по возрастанию, по убыванию, без сортировки. */
export const toggleSort = (sort: GridSort | null | undefined, columnId: string): GridSort | null => {
	if (sort?.columnId !== columnId) {
		return { columnId, direction: SortDirection.Asc };
	}

	return sort.direction === SortDirection.Asc ? { columnId, direction: SortDirection.Desc } : null;
};

export const getPageCount = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize));

/** Текущая страница и соседние с обеих сторон, всего не больше `maxCount`. На краях ближайшие к краю. */
export const getPageNumbers = (page: number, pageCount: number, maxCount: number) => {
	const length = Math.min(maxCount, pageCount);
	const before = Math.floor((length - 1) / 2);
	const first = Math.min(Math.max(page - before, 1), pageCount - length + 1);

	return Array.from({ length }, (_, index) => first + index);
};

const isSort = (value: unknown): value is GridSort => {
	const { columnId, direction } = (value ?? {}) as Partial<GridSort>;

	return typeof columnId === 'string' && Object.values(SortDirection).some((known) => known === direction);
};

/** Число, в том числе строкой, как в адресе. */
const toPositive = (value: unknown, fallback: number) => {
	const number = typeof value === 'string' ? Number(value) : value;

	return typeof number === 'number' && Number.isSafeInteger(number) && number > 0 ? number : fallback;
};

/**
 * Настройки из адреса или хранилища: всё, чему нельзя верить, заменяется исходным.
 * Вызывайте до первого запроса, например в `useState(() => checkGridQuery(…))`.
 */
export const checkGridQuery = <T>(
	saved: Readonly<Partial<Record<keyof GridQuery, unknown>>> | null | undefined,
	defaults: GridQuery,
	columns: ReadonlyArray<GridColumn<T>>
): GridQuery => {
	const sort = saved?.sort;
	const groups = Array.isArray(saved?.groups)
		? saved.groups.filter((group: unknown, index, all): group is GridSort => isSort(group)
			&& columns.some(({ id, groupValue }) => groupValue && id === group.columnId)
			// повтор колонки дал бы группу внутри такой же группы
			&& all.findIndex((other) => isSort(other) && other.columnId === group.columnId) === index)
		: defaults.groups;
	const isKnown = isSort(sort) && columns.some(({ id, sortable = true }) => sortable && id === sort.columnId);

	return {
		page: toPositive(saved?.page, defaults.page),
		pageSize: toPositive(saved?.pageSize, defaults.pageSize),
		sort: sort === null || isKnown ? sort : defaults.sort,
		groups
	};
};
