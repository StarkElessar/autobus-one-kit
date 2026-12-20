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

/** Все колонки в нужном порядке, со своими `hidden` и `pinned`. Скрытые остаются: они нужны меню. */
export const arrangeColumns = <T>(
	columns: ReadonlyArray<GridColumn<T>>,
	{ order, visible, pinned }: Omit<GridColumnsState, 'widths'>
) => {
	const sorted = order ? sortColumns(columns, order) : columns;

	if (!visible && !pinned) {
		return sorted;
	}

	return sorted.map((column) => ({
		...column,
		hidden: !(visible?.[column.id] ?? !column.hidden),
		pinned: pinned?.[column.id] ?? column.pinned
	}));
};

/** Имена видимых колонок по порядку. Пригодится в запросе, когда сервер считает только нужное. */
export const getVisibleColumnIds = <T>(columns: ReadonlyArray<GridColumn<T>>, state: GridColumnsState = {}) =>
	arrangeColumns(columns, state).filter(({ hidden }) => !hidden).map(({ id }) => id);
