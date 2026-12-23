import { getMonthDays } from '#internal/date/date';
import type { ScheduleRange } from '#internal/schedule/schedule-props';
import { getScheduleRange } from '#internal/schedule/schedule-range';

import { SchedulerView } from './scheduler-view';

/** Видимые дни для этой даты: первый и последний. В месяце вместе с днями соседних месяцев. */
export function getSchedulerRange(date: Date, view: SchedulerView): ScheduleRange {
	const range = getScheduleRange(date, view);

	if (view !== SchedulerView.Month) {
		return range;
	}

	const days = getMonthDays(date);

	return { start: days[0] ?? range.start, end: days[days.length - 1] ?? range.end };
}
