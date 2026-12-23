import type { ScheduleAxis } from '#internal/schedule/schedule-axis';
import { dayMs, minuteMs, toLocalDay } from '#internal/schedule/wall-time';

import type { ShownEvent } from './place-events';

/** Событие в одном из своих дней. Время в минутах от полуночи. */
export interface AgendaItem<T> {
	item: ShownEvent<T>;
	/** `null`: началось раньше этого дня. */
	start: number | null;
	/** `null`: кончится позже этого дня. */
	end: number | null;
	isWholeDay: boolean;
}

export interface AgendaDay<T> {
	day: Date;
	items: Array<AgendaItem<T>>;
}

const dayMinutes = dayMs / minuteMs;

/** Дни повестки, в которых что-то есть. Событие стоит в каждом своём дне. */
export function getAgendaDays<T>({ start, days }: ScheduleAxis, items: ReadonlyArray<ShownEvent<T>>): Array<AgendaDay<T>> {
	return Array.from(
		{ length: days },
		(_, index): AgendaDay<T> => {
			const dayStart = start + index * dayMs;
			const toMinutes = (time: number) => Math.floor((time - dayStart) / minuteMs);

			return {
				day: toLocalDay(dayStart),
				items: items
				// событие без длительности тоже стоит в своём дне
					.filter(({ span }) => span.start < dayStart + dayMs && Math.max(span.end, span.start + 1) > dayStart)
					.map((item): AgendaItem<T> => {
						const [from, to] = [toMinutes(item.span.start), toMinutes(item.span.end)];

						return {
							item,
							start: from < 0 ? null : from,
							// конец бывает раньше начала по ошибке: тогда видны просто его часы
							end: to > dayMinutes ? null : (to % dayMinutes + dayMinutes) % dayMinutes || to,
							// конец дня пишут и как 23:59
							isWholeDay: from <= 0 && to >= dayMinutes - 1
						};
					})
					.sort((first, second) =>
						(first.start ?? 0) - (second.start ?? 0) || (first.end ?? dayMinutes) - (second.end ?? dayMinutes))
			};
		}
	).filter((day) => day.items.length > 0);
}
