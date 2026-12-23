import type { ScheduleAxis } from '#internal/schedule/schedule-axis';
import { dayMs, hourMs, type WallTime } from '#internal/schedule/wall-time';

/** Где лежит событие: в сетке по получасам или в строке по дням. */
export type SchedulerArea = 'time' | 'days';

/** Место под указателем. */
export interface PointerPlace {
	/** Полночь дня. */
	day: WallTime;
	/** Получасов от полуночи, с долями. В строке по дням всегда 0. */
	rows: number;
}

/** Первый и последний видимые получасы дня. */
export const getVisibleRows = ({ from, to, cellMs }: ScheduleAxis): [first: number, last: number] =>
	[from * hourMs / cellMs, to * hourMs / cellMs - 1];

const getIndex = (offset: number, size: number, count: number) =>
	Math.min(count - 1, Math.max(0, Math.floor(offset / size * count)));

/** Ближайшее к указателю место сетки. `null`: сетки в разметке нет. */
export function getPointerPlace(root: HTMLElement, area: SchedulerArea, x: number, y: number, axis: ScheduleAxis): PointerPlace | null {
	const { start, days, cellsInDay } = axis;

	if (area === 'time') {
		const rect = root.querySelector('[data-scheduler-days]')?.getBoundingClientRect();

		return rect
			? {
				day: start + getIndex(x - rect.left, rect.width, days) * dayMs,
				rows: getVisibleRows(axis)[0] + Math.min(1, Math.max(0, (y - rect.top) / rect.height)) * cellsInDay
			}
			: null;
	}

	const lines = [...root.querySelectorAll('[data-scheduler-row]')].map((line) => line.getBoundingClientRect());
	// строка, которая началась выше указателя последней
	const index = Math.max(0, lines.filter(({ top }) => top <= y).length - 1);
	const rect = lines[index];
	const daysInLine = days / Math.max(1, lines.length);

	return rect ? { day: start + (index * daysInLine + getIndex(x - rect.left, rect.width, daysInLine)) * dayMs, rows: 0 } : null;
}
