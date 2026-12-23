import type { ScheduleAxis } from '#internal/schedule/schedule-axis';
import type { ScheduleEventLook } from '#internal/schedule/schedule-props';

import type { ShownEvent } from './place-events';
import type { SchedulerProps } from './scheduler-types';
import type { SchedulerDrag } from './use-scheduler-drag';

/** Общее у сетки по часам и у месяца. */
export interface SchedulerGridProps<T> extends Pick<SchedulerProps<T>, 'onSlotClick' | 'onSlotDoubleClick'> {
	dayAxis: ScheduleAxis;
	today: Date;
	look: ScheduleEventLook<T>;
	drag: SchedulerDrag<T>;
	/** Открыть день. `undefined`: вида «День» нет. */
	onOpenDay: ((day: Date) => void) | undefined;
}

export const toList = <T>(item: ShownEvent<T> | null): Array<ShownEvent<T>> => item ? [item] : [];
