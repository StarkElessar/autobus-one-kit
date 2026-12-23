import { DateUnit, isSame } from '../date/date';
import { toValidDate } from '../date/use-date-value';
import { useControllableState } from '../use-controllable-value';

import type { ScheduleProps, ScheduleRange } from './schedule-props';
import { getScheduleRange } from './schedule-range';
import { ScheduleView } from './schedule-view';
import { useNow } from './use-now';
import { toLocalDay, toWallTime } from './wall-time';

type StateOptions = Pick<
	ScheduleProps<unknown>,
	'date' | 'defaultDate' | 'onDateChange' | 'view' | 'defaultView' | 'onViewChange' | 'onRangeChange' | 'timeZone'
> & { views: readonly ScheduleView[] };

const isSameRange = (first: ScheduleRange, second: ScheduleRange) =>
	isSame(first.start, second.start, DateUnit.Day) && isSame(first.end, second.end, DateUnit.Day);

/** Дата, вид и переходы между периодами. */
export function useScheduleState({
	date: givenDate,
	defaultDate,
	onDateChange,
	view: givenView,
	defaultView,
	onViewChange,
	onRangeChange,
	timeZone,
	views
}: StateOptions) {
	const now = useNow();
	const today = toLocalDay(toWallTime(now, timeZone));
	const [ownDate, setDate] = useControllableState({
		value: givenDate,
		defaultValue: defaultDate ?? today,
		onValueChange: onDateChange,
		isEqual: (first, second) => isSame(first, second, DateUnit.Day)
	});
	const [view, setView] = useControllableState<ScheduleView>({
		value: givenView,
		defaultValue: defaultView ?? views[0] ?? ScheduleView.Day,
		onValueChange: onViewChange
	});
	// дата из адреса страницы бывает неверной
	const date = toValidDate(ownDate) ?? today;
	const range = getScheduleRange(date, view);

	return {
		now,
		today,
		date,
		view,
		range,
		/** Человек выбрал другой день или вид. */
		go: (nextDate: Date, nextView: ScheduleView = view) => {
			const next = getScheduleRange(nextDate, nextView);

			setDate(nextDate);
			setView(nextView);

			if (!isSameRange(range, next)) {
				onRangeChange?.(next);
			}
		}
	};
}
