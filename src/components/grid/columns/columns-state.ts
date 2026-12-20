import type { GridColumn } from '../table/column';
import type { ColumnWidths } from '../table/layout';

/** Только то, что отличается от описания колонок: новая колонка в коде не потеряется из-за старых настроек. */
export interface GridColumnsState {
	/** Имена по порядку. Колонки, которых тут нет, встают после той, за которой они описаны. */
	order?: readonly string[] | undefined;
	visible?: Readonly<Record<string, boolean>> | undefined;
	pinned?: Readonly<Record<string, boolean>> | undefined;
	widths?: ColumnWidths | undefined;
}

const sortColumns = <T>(columns: ReadonlyArray<GridColumn<T>>, order: readonly string[]) => {
	const byId = new Map(columns.map((column) => [column.id, column]));
	const sorted = [...new Set(order)].flatMap((id) => byId.get(id) ?? []);
	const known = new Set(sorted);

	for (const [index, column] of columns.entries()) {
		if (!known.has(column)) {
			const previous = columns[index - 1];

			sorted.splice(previous ? sorted.indexOf(previous) + 1 : 0, 0, column);
			known.add(column);
		}
	}

	return sorted;
};

/** Колонка, у которой `hidden` уже учитывает настройки. */
export interface ArrangedColumn<T> extends GridColumn<T> {
	/** Скрыта ли по своему описанию. */
	hiddenByDefault?: boolean | undefined;
}

/** Все колонки в нужном порядке, со своими `hidden` и `pinned`. Скрытые остаются: они нужны меню. */
export const arrangeColumns = <T>(
	columns: ReadonlyArray<GridColumn<T>>,
	{ order, visible, pinned }: Omit<GridColumnsState, 'widths'>
): ReadonlyArray<ArrangedColumn<T>> => {
	const sorted = order ? sortColumns(columns, order) : columns;

	if (!visible && !pinned) {
		return sorted;
	}

	return sorted.map((column) => ({
		...column,
		hiddenByDefault: Boolean(column.hidden),
		hidden: !(visible?.[column.id] ?? !column.hidden),
		pinned: pinned?.[column.id] ?? column.pinned
	}));
};

/** Имена видимых колонок по порядку. Пригодится в запросе, когда сервер считает только нужное. */
export const getVisibleColumnIds = <T>(columns: ReadonlyArray<GridColumn<T>>, state: GridColumnsState = {}) =>
	arrangeColumns(columns, state).filter(({ hidden }) => !hidden).map(({ id }) => id);

/** Колонки, которые есть в списке меню: служебных там нет. */
export const getListedColumns = <T>(columns: ReadonlyArray<GridColumn<T>>) => columns.filter(({ menu = true }) => menu);

/** Порядок, в котором колонка поменялась местами с видимой соседкой. `null`: в эту сторону соседки нет. */
export const moveColumn = <T>(columns: ReadonlyArray<GridColumn<T>>, columnId: string, step: 1 | -1) => {
	const listed = getListedColumns(columns);
	const shown = listed.filter(({ hidden }) => !hidden);
	const index = shown.findIndex(({ id }) => id === columnId);
	const column = shown[index];
	const next = shown[index + step];

	// закреплённые всегда стоят первыми, через эту границу колонка не переходит
	if (!column || !next || Boolean(column.pinned) !== Boolean(next.pinned)) {
		return null;
	}

	const order = listed.map(({ id }) => id).filter((id) => id !== columnId);

	order.splice(order.indexOf(next.id) + (step === 1 ? 1 : 0), 0, columnId);

	return order;
};

/** Видна ли колонка по настройкам или, если там о ней ничего нет, по своему описанию. */
export const isSavedVisible = <T>(columns: ReadonlyArray<ArrangedColumn<T>>, visible: GridColumnsState['visible'], columnId: string) => {
	const column = columns.find(({ id }) => id === columnId);

	return visible?.[columnId] ?? !(column?.hiddenByDefault ?? column?.hidden);
};
