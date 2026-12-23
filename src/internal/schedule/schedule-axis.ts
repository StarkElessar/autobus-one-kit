import { dayMs, hourMs, toLocalDay, type WallTime } from './wall-time';

interface AxisOptions {
	/** Полночь первого дня. */
	start: WallTime;
	days: number;
	/** Видимые часы. */
	from: number;
	to: number;
	/** Ячейка это целый день: месяц и полоса длинных событий. */
	isDaily: boolean;
}

/** Ось времени: дни подряд, в каждом только видимые часы. */
export interface ScheduleAxis extends AxisOptions {
	/** Самая мелкая часть сетки: полчаса или день. */
	cellMs: number;
	cellsInDay: number;
	cells: number;
}

/** Номера ячеек, последняя не входит. */
export interface CellSpan {
	from: number;
	to: number;
}

export function createAxis(options: AxisOptions): ScheduleAxis {
	const cellMs = options.isDaily ? dayMs : hourMs / 2;
	const cellsInDay = (options.to - options.from) * hourMs / cellMs;

	return { ...options, cellMs, cellsInDay, cells: options.days * cellsInDay };
}

/** Сколько ячеек, целых и частей, прошло от начала оси. Спрятанные часы места не занимают. */
export function countCells({ start, days, from, cellMs, cellsInDay }: ScheduleAxis, time: WallTime): number {
	const day = Math.min(days, Math.max(0, Math.floor((time - start) / dayMs)));
	const rest = time - start - day * dayMs - from * hourMs;

	return day * cellsInDay + (day === days ? 0 : Math.min(cellsInDay, Math.max(0, rest / cellMs)));
}

/** Место времени на оси. `null`: этого времени не видно. */
export function getAxisPosition(axis: ScheduleAxis, time: WallTime): number | null {
	const hours = (time - axis.start) % dayMs / hourMs;
	const isInside = time >= axis.start && time < axis.start + axis.days * dayMs && hours >= axis.from && hours < axis.to;

	return isInside ? countCells(axis, time) : null;
}

/** Ячейки, которые занимает событие. `null`: его не видно. */
export function getSpanCells(axis: ScheduleAxis, start: WallTime, end: WallTime): CellSpan | null {
	if (end <= start) {
		const position = getAxisPosition(axis, start);

		return position === null ? null : { from: Math.floor(position), to: Math.floor(position) + 1 };
	}

	const [from, to] = [Math.floor(countCells(axis, start)), Math.ceil(countCells(axis, end))];

	return from < to ? { from, to } : null;
}

/** Время, с которого начинается ячейка. От части ячейки время внутри неё. */
export function getCellStart({ start, from, cellMs, cellsInDay }: ScheduleAxis, cell: number): WallTime {
	const day = Math.floor(cell / cellsInDay);

	return start + day * dayMs + from * hourMs + (cell - day * cellsInDay) * cellMs;
}

/** Часы от `from` до `to`. */
export const getAxisHours = ({ from, to }: ScheduleAxis) => Array.from({ length: to - from }, (_, index) => from + index);

export const getAxisDays = ({ start, days }: ScheduleAxis) => Array.from({ length: days }, (_, index) => toLocalDay(start + index * dayMs));
