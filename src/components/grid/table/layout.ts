import type { CSSProperties } from 'react';

import { getColumnWidth, type GridColumn } from './column';

export type ColumnWidths = Readonly<Record<string, number>>;

export const getWidthVar = (index: number) => `--grid-width-${String(index)}`;
/** Ширина видимой части таблицы, без полосы прокрутки. */
export const viewWidthVar = '--grid-view-width';
export const getStartVar = (index: number) => `--grid-start-${String(index)}`;

/**
 * Ширины колонок и отступы закреплённых. Всё лежит в переменных на таблице: чтобы изменить ширину, строки трогать не нужно.
 * Закреплённые колонки уже стоят первыми.
 */
export function getTableStyle<T>(columns: ReadonlyArray<GridColumn<T>>, widths: ColumnWidths | undefined): CSSProperties {
	const sizes = columns.map((column) => widths?.[column.id] ?? getColumnWidth(column));
	/** Ширины уже меняли: остаток места забирает последняя колонка, остальные не растягиваются. */
	const isResized = columns.some(({ id }) => widths?.[id] !== undefined);
	const getSum = (list: readonly number[]) => list.reduce((sum, size) => sum + size, 0);
	const total = getSum(sizes);
	const stretched = getSum(sizes.filter((_, index) => columns[index]?.stretch ?? true));
	const fixed = total - stretched;
	const style: Record<string, string | number> = { minInlineSize: total };
	let start = 0;
	let startFixed = 0;

	/** Доля свободного места. Ширину видимой части таблица пишет в переменную сама, до этого колонки имеют свою ширину. */
	const stretch = (size: number) => stretched && !isResized
		? `max(${String(size)}px, (var(${viewWidthVar}, 0px) - ${String(fixed)}px) * ${String(size / stretched)})`
		: `${String(size)}px`;

	for (const [index, size] of sizes.entries()) {
		const isStretched = columns[index]?.stretch ?? true;
		const width = isStretched ? stretch(size) : `${String(size)}px`;

		style[getWidthVar(index)] = isResized && index === sizes.length - 1 ? 'auto' : width;

		if (columns[index]?.pinned) {
			// растянутые колонки сдвигают отступ в той же пропорции
			style[getStartVar(index)] = `calc(${String(startFixed)}px + ${stretch(start)})`;
		}

		if (isStretched) {
			start += size;
		}
		else {
			startFixed += size;
		}
	}

	return style;
}
