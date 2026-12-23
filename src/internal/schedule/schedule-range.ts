import { addDays, addMonths, DateUnit, endOf, getWeekday, startOf } from '../date/date';
import { getDateNames } from '../date/date-names';
import { formatDate } from '../date/date-text';

import type { ScheduleRange } from './schedule-props';
import { ScheduleView } from './schedule-view';

/** Период, который виден для этой даты: первый и последний день. */
export function getScheduleRange(date: Date, view: ScheduleView): ScheduleRange {
	const day = startOf(date, DateUnit.Day);

	switch (view) {
		case ScheduleView.Day:
			return { start: day, end: day };
		case ScheduleView.Week: {
			const start = addDays(day, -getWeekday(day));

			return { start, end: addDays(start, 6) };
		}
		case ScheduleView.Month:
			return { start: startOf(day, DateUnit.Month), end: startOf(endOf(day, DateUnit.Month), DateUnit.Day) };
	}
}

/** Дата в соседнем периоде. */
export function moveScheduleDate(date: Date, view: ScheduleView, step: 1 | -1): Date {
	return view === ScheduleView.Month
		? addMonths(date, step)
		: addDays(date, view === ScheduleView.Week ? step * 7 : step);
}

export function getScheduleTitle(date: Date, view: ScheduleView, locale: string): string {
	const { start, end } = getScheduleRange(date, view);

	return {
		[ScheduleView.Day]: () => getDateNames(locale).formatFull(date),
		[ScheduleView.Week]: () => `${formatDate(start)} - ${formatDate(end)}`,
		[ScheduleView.Month]: () => formatDate(date, { unit: DateUnit.Month, locale })
	}[view]();
}
