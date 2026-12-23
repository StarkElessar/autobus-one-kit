import type { EventSpan } from './event-span';
import { ScheduleHours } from './schedule-hours';
import { dayMs, hourMs } from './wall-time';

/** Часы суток, которые видны. */
export interface VisibleHours {
	from: number;
	to: number;
}

interface VisibleHoursOptions {
	hours: ScheduleHours;
	workDayStart: number;
	workDayEnd: number;
	spans: readonly EventSpan[];
	range: EventSpan;
}

const wholeDay: VisibleHours = { from: 0, to: 24 };

function getEventHours(spans: readonly EventSpan[], range: EventSpan): VisibleHours {
	let from = 24;
	let to = 0;

	for (const span of spans) {
		const start = Math.max(span.start, range.start);
		// событие без длительности или с концом раньше начала тоже занимает свой час
		const end = Math.min(Math.max(span.end, span.start + 1), range.end);

		if (start >= end) {
			continue;
		}

		const day = Math.floor(start / dayMs) * dayMs;

		if (end > day + dayMs) {
			return wholeDay;
		}

		from = Math.min(from, Math.floor((start - day) / hourMs));
		to = Math.max(to, Math.ceil((end - day) / hourMs));
	}

	return from < to ? { from, to } : wholeDay;
}

export function getVisibleHours({
	hours,
	workDayStart,
	workDayEnd,
	spans,
	range
}: VisibleHoursOptions): VisibleHours {
	if (hours === ScheduleHours.Events) {
		return getEventHours(spans, range);
	}

	const from = Math.max(0, Math.floor(workDayStart));
	const to = Math.min(24, Math.ceil(workDayEnd));

	return hours === ScheduleHours.Work && from < to ? { from, to } : wholeDay;
}
