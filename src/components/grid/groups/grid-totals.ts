import type { GridColumn } from '../table/column';

/** Итоги по именам колонок. */
export type GridTotals = Readonly<Record<string, number | null | undefined>>;

/** Колонки, по которым нужен итог: их имена страница передаёт серверу. */
export const getTotalColumnIds = <T>(columns: ReadonlyArray<GridColumn<T>>) =>
	columns.filter(({ total }) => total).map(({ id }) => id);
