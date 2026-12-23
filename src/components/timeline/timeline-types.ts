import type { MouseEvent, ReactNode } from 'react';

import type { ScheduleKey, ScheduleProps } from '#internal/schedule/schedule-props';

/** Место, на которое нажали. */
export interface TimelineSlot<R> {
	row: R;
	start: Date;
	end: Date;
}

export interface TimelineProps<T, R> extends ScheduleProps<T> {
	/** Строки в нужном порядке, вместе со своими строками вроде «без машины». */
	rows: readonly R[];
	getRowKey: (row: R) => ScheduleKey;
	/** Заголовок строки: текст, ссылка, несколько строк. */
	renderRow: (row: R) => ReactNode;
	/** Ключ строки, в которой лежит событие. */
	getEventRow: (event: T) => ScheduleKey | null | undefined;
	/** Между строками с разными группами жирная черта. */
	getRowGroup?: ((row: R) => ScheduleKey) | undefined;
	/** Над столбцом строк. */
	rowsTitle?: ReactNode;
	/** Высота события. @default 40 */
	eventHeight?: number | undefined;
	/** Наименьшая ширина часа, в месяце дня. @default 60 */
	columnWidth?: number | undefined;
	/** Ширина столбца строк. @default 200 */
	rowHeaderWidth?: number | undefined;
	/** `fill`: всё место, которое дала страница. @default 'fill' */
	height?: number | 'fill' | undefined;
	/** Вместо строк, когда их нет. */
	emptyText?: ReactNode;
	/** Под лентой вместо числа строк. `null`: ничего. */
	footer?: ReactNode;
	onSlotClick?: ((slot: TimelineSlot<R>, nativeEvent: MouseEvent<HTMLElement>) => void) | undefined;
	onSlotDoubleClick?: ((slot: TimelineSlot<R>, nativeEvent: MouseEvent<HTMLElement>) => void) | undefined;
}
