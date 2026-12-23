import { DateUnit, isSame } from '../date/date';
import { toValidDate } from '../date/use-date-value';
import { useControllableState } from '../use-controllable-value';

import type { ScheduleProps, ScheduleRange } from './schedule-props';
import type { ScheduleView } from './schedule-view';
import { useNow } from './use-now';
import { toLocalDay, toWallTime } from './wall-time';

type StateOptions<V extends ScheduleView> = Pick<
	ScheduleProps<unknown, V>,
	'date' | 'defaultDate' | 'onDateChange' | 'view' | 'defaultView' | 'onViewChange' | 'onRangeChange' | 'timeZone'
> & {
	views: readonly V[];
	/** Вид, если `views` пуст. */
	fallbackView: V;
	/** Видимые дни. */
	getRange: (date: Date, view: V) => ScheduleRange;
};

const isSameRange = (first: ScheduleRange, second: ScheduleRange) =>
	isSame(first.start, second.start, DateUnit.Day) && isSame(first.end, second.end, DateUnit.Day);

/** Дата, вид и переходы между периодами. */
export function useScheduleState<V extends ScheduleView>({
	date: givenDate,
	defaultDate,
	onDateChange,
	view: givenView,
	defaultView,
	onViewChange,
	onRangeChange,
	timeZone,
	views,
	fallbackView,
	getRange
}: StateOptions<V>) {
	const now = useNow();
	const today = toLocalDay(toWallTime(now, timeZone));
	const [ownDate, setDate] = useControllableState({
		value: givenDate,
		defaultValue: defaultDate ?? today,
		onValueChange: onDateChange,
		isEqual: (first, second) => isSame(first, second, DateUnit.Day)
	});
	const [view, setView] = useControllableState<V>({
		value: givenView,
		defaultValue: defaultView ?? views[0] ?? fallbackView,
		onValueChange: onViewChange
	});
	// дата из адреса страницы бывает неверной
	const date = toValidDate(ownDate) ?? today;
	const range = getRange(date, view);

	return {
		now,
		today,
		date,
		view,
		range,
		/** Человек выбрал другой день или вид. */
		go: (nextDate: Date, nextView: V = view) => {
			const next = getRange(nextDate, nextView);

			setDate(nextDate);
			setView(nextView);

			if (!isSameRange(range, next)) {
				onRangeChange?.(next);
			}
		}
	};
}
