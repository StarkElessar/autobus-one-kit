import type { MouseEvent } from 'react';

import type { ScheduleProps } from '#internal/schedule/schedule-props';

/** Место, на которое нажали: полчаса или день. */
export interface SchedulerSlot {
	start: Date;
	end: Date;
}

/** Новое время события. */
export interface SchedulerChange {
	start: Date;
	end: Date;
}

export interface SchedulerProps<T> extends ScheduleProps<T> {
	/** Событие можно переносить: все или по одному. @default false */
	canMove?: boolean | ((event: T) => boolean) | undefined;
	/** Событие можно растягивать: все или по одному. @default false */
	canResize?: boolean | ((event: T) => boolean) | undefined;
	/** Событие перенесли или растянули. Пока Promise не ответил, оно стоит на новом месте. */
	onEventChange?: ((event: T, change: SchedulerChange) => void | Promise<unknown>) | undefined;
	onSlotClick?: ((slot: SchedulerSlot, nativeEvent: MouseEvent<HTMLElement>) => void) | undefined;
	onSlotDoubleClick?: ((slot: SchedulerSlot, nativeEvent: MouseEvent<HTMLElement>) => void) | undefined;
}
