import type { EventSpan } from '#internal/schedule/event-span';
import { dayMs, fromWallTime, type WallTime } from '#internal/schedule/wall-time';

import type { SchedulerChange } from './scheduler-types';

/** Край события, за который его растягивают. */
export type EventEdge = 'start' | 'end';

interface ResizeOptions {
	edge: EventEdge;
	/** Начало ячейки под указателем. */
	cell: WallTime;
	/** Полчаса или день. */
	cellMs: number;
}

const floorTo = (time: WallTime, step: number) => Math.floor(time / step) * step;

export const moveSpan = ({ start, end }: EventSpan, shift: number): EventSpan => ({ start: start + shift, end: end + shift });

/** Ставит край на ячейку. По дням двигается только день, время края остаётся. */
export function resizeSpan(span: EventSpan, { edge, cell, cellMs }: ResizeOptions): EventSpan {
	const { start, end } = span;
	const first = floorTo(start, cellMs);
	const last = floorTo(Math.max(end - 1, start), cellMs);
	const isDaily = cellMs === dayMs;

	if (edge === 'end') {
		const target = Math.max(cell, first);

		if (target === last) {
			return span;
		}

		const moved = isDaily ? end + target - last : target + cellMs;

		// с 22:00 до 06:00 в один день не сжать: конец оказался бы раньше начала
		return { start, end: moved > start ? moved : moved + cellMs };
	}

	const target = Math.min(cell, last);

	if (target === first) {
		return span;
	}

	const moved = isDaily ? start + target - first : target;

	// у события, которое кончилось раньше начала, сравнивать не с чем
	return { start: moved < end || end <= start ? moved : moved - cellMs, end };
}

/** Новое время датами. Край, который не трогали, остаётся с точностью до секунд. */
export function toChange(
	dates: SchedulerChange,
	span: EventSpan,
	next: EventSpan,
	timeZone: string | undefined
): SchedulerChange {
	const start = next.start === span.start ? dates.start : fromWallTime(next.start, timeZone);
	const end = next.end === span.end ? dates.end : fromWallTime(next.end, timeZone);

	// весной край мог попасть на пропущенный час и обогнать другой
	return { start, end: next.end > next.start && end <= start ? new Date(start.getTime() + next.end - next.start) : end };
}
