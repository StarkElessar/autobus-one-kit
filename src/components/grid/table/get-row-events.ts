import type { MouseEvent, PointerEvent, SyntheticEvent } from 'react';

import type { GridColumn } from './column';
import type { GridFeature, RowHandler } from './feature';
import { GridLine, type GridLines } from './grid-line';

/** Нажимаются сами, строка тут ни при чём. */
const controls = 'a, button, input, select, textarea, label, summary, [role="button"], [contenteditable]';

interface RowEventsOptions<T> {
	lines: GridLines<T>;
	/** Видимые колонки по порядку. */
	columns: ReadonlyArray<GridColumn<T>>;
	features: ReadonlyArray<GridFeature<T>>;
}

/** Обработчики на всё тело таблицы. Своих у строк нет, поэтому из-за них строки не перерисовываются. */
export function getRowEvents<T>({ lines, columns, features }: RowEventsOptions<T>) {
	const send = <E extends SyntheticEvent<HTMLElement>>(
		event: E,
		getHandler: (feature: GridFeature<T>) => RowHandler<T, E> | undefined,
		withControls = false
	) => {
		const target = event.target as Element;
		const row = target.closest<HTMLTableRowElement>('tr[data-index]');

		// событие бывает и чужим: из грида внутри ячейки или из окна, которое открыто из неё
		if (
			event.defaultPrevented
			|| row?.parentElement !== event.currentTarget
			|| target.closest('[data-grid]') !== row.closest('[data-grid]')
			|| row.contains(target.closest('dialog, [popover]'))
			|| (!withControls && row.contains(target.closest(controls)))
		) {
			return;
		}

		const line = lines[Number(row.dataset['index'])];
		const column = columns[[...row.cells].findIndex((cell) => cell.contains(target))];

		if (line === undefined || line instanceof GridLine || !column) {
			return;
		}

		for (const feature of features) {
			getHandler(feature)?.(line, column, event, lines);
		}
	};

	return {
		onClick: (event: MouseEvent<HTMLElement>) => {
			send(event, ({ onRowClick }) => onRowClick);
		},
		onDoubleClick: (event: MouseEvent<HTMLElement>) => {
			send(event, ({ onRowDoubleClick }) => onRowDoubleClick);
		},
		onContextMenu: (event: MouseEvent<HTMLElement>) => {
			send(event, ({ onRowContextMenu }) => onRowContextMenu, true);
		},
		onPointerDown: (event: PointerEvent<HTMLElement>) => {
			send(event, ({ onRowPointerDown }) => onRowPointerDown);
		}
	};
}
