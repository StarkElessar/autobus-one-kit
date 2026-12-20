import type { CSSProperties } from 'react';

import { getColumnWidth, type GridColumn } from './column';

export type ColumnWidths = Readonly<Record<string, number>>;

export const getWidthVar = (index: number) => `--grid-width-${String(index)}`;
export const getStartVar = (index: number) => `--grid-start-${String(index)}`;

/**
 * Ширины колонок и отступы закреплённых. Всё лежит в переменных на таблице: чтобы изменить ширину, строки трогать не нужно.
 * Закреплённые колонки уже стоят первыми.
 */
export function getTableStyle<T>(columns: ReadonlyArray<GridColumn<T>>, widths: ColumnWidths | undefined): CSSProperties {
	const sizes = columns.map((column) => widths?.[column.id] ?? getColumnWidth(column));
	/** Ширины уже меняли: остаток места забирает последняя колонка, остальные не растягиваются. */
	const isResized = columns.some(({ id }) => widths?.[id] !== undefined);
	const total = sizes.reduce((sum, size) => sum + size, 0);
	const style: Record<string, string | number> = { minInlineSize: total };
	let start = 0;

	for (const [index, size] of sizes.entries()) {
		style[getWidthVar(index)] = isResized && index === sizes.length - 1 ? 'auto' : `${String(size)}px`;

		if (columns[index]?.pinned) {
			// растянутые колонки сдвигают отступ в той же пропорции
			style[getStartVar(index)] = isResized ? `${String(start)}px` : `max(${String(start)}px, ${String(start / total * 100)}%)`;
		}

		start += size;
	}

	return style;
}
