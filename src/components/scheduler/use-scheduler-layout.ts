import { useMemo } from 'react';

import { type EventSpan, toEventDate, toEventSpan } from '#internal/schedule/event-span';
import { createAxis } from '#internal/schedule/schedule-axis';
import type { ScheduleHours } from '#internal/schedule/schedule-hours';
import type { EventDates, ScheduleKey, ScheduleProps, ScheduleRange } from '#internal/schedule/schedule-props';
import { getVisibleHours } from '#internal/schedule/visible-hours';
import { dayMs, minuteMs, toWallDay } from '#internal/schedule/wall-time';

import type { ShownEvent } from './place-events';

interface LayoutOptions<T> extends Pick<ScheduleProps<T>, 'events' | 'getEventKey' | 'getStart' | 'getEnd' | 'timeZone'> {
	/** Новое время событий, которые сохраняются. */
	pending: ReadonlyMap<ScheduleKey, EventDates>;
	range: ScheduleRange;
	hours: ScheduleHours;
	workDayStart: number;
	workDayEnd: number;
}

/** Событие от суток. Конец дня пишут и как 23:59. Если края нет, считается видимая часть. */
const isLong = ({ start, end }: EventSpan, range: EventSpan) =>
	(end === Infinity ? range.end : end) - (start === -Infinity ? range.start : start) >= dayMs - minuteMs;

/** События с их временем и оси сетки: по получасам и по дням. */
export function useSchedulerLayout<T>({
	events,
	getEventKey,
	getStart,
	getEnd,
	timeZone,
	pending,
	range,
	hours,
	workDayStart,
	workDayEnd
}: LayoutOptions<T>) {
	const start = toWallDay(range.start);
	const days = Math.round((toWallDay(range.end) - start) / dayMs) + 1;

	const items = useMemo(
		() => events.map((event): ShownEvent<T> => {
			const key = getEventKey(event);
			const dates = pending.get(key) ?? { start: toEventDate(getStart(event)), end: toEventDate(getEnd(event)) };

			return { event, key, dates, span: toEventSpan(dates.start, dates.end, timeZone) };
		}),
		[events, getEventKey, getStart, getEnd, timeZone, pending]
	);
	const [short, long] = useMemo(
		() => {
			const period = { start, end: start + days * dayMs };

			return [items.filter(({ span }) => !isLong(span, period)), items.filter(({ span }) => isLong(span, period))];
		},
		[items, start, days]
	);
	const { from, to } = useMemo(
		() => getVisibleHours({
			hours,
			workDayStart,
			workDayEnd,
			spans: short.map(({ span }) => span),
			range: { start, end: start + days * dayMs }
		}),
		[hours, workDayStart, workDayEnd, short, start, days]
	);
	const timeAxis = useMemo(() => createAxis({ start, days, from, to, isDaily: false }), [start, days, from, to]);
	const dayAxis = useMemo(() => createAxis({ start, days, from: 0, to: 24, isDaily: true }), [start, days]);

	return { items, short, long, timeAxis, dayAxis };
}
