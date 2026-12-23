import type { ScheduleRange } from '#internal/schedule/schedule-props';
import { getScheduleRange } from '#internal/schedule/schedule-range';

import type { TimelineView } from './timeline-view';

/** Период, который лента покажет для этой даты: первый и последний день. */
export const getTimelineRange = (date: Date, view: TimelineView): ScheduleRange => getScheduleRange(date, view);
