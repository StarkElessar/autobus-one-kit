import { createDate } from '../date/date';

/**
 * Время на стене: миллисекунды, как если бы часы пояса показывали UTC. Сутки в нём всегда 24 часа,
 * поэтому сетка ровная и в день перевода часов.
 */
export type WallTime = number;

export const minuteMs = 60_000;
export const hourMs = 60 * minuteMs;
export const dayMs = 24 * hourMs;

/** Пояс меняет смещение только на границе четверти часа, внутри неё его можно запомнить. */
const bucketMs = 15 * minuteMs;

const readers = new Map<string, (time: number) => number>();

/** Насколько часы пояса впереди UTC в этот момент. */
function createOffsetReader(timeZone: string): (time: number) => number {
	const format = new Intl.DateTimeFormat(
		'en-US',
		{
			timeZone,
			calendar: 'gregory',
			numberingSystem: 'latn',
			hourCycle: 'h23',
			year: 'numeric',
			month: 'numeric',
			day: 'numeric',
			hour: 'numeric',
			minute: 'numeric'
		}
	);
	const known = new Map<number, number>();

	return (time) => {
		const bucket = Math.floor(time / bucketMs) * bucketMs;
		let offset = known.get(bucket);

		if (offset === undefined) {
			const parts = new Map(format.formatToParts(bucket).map(({ type, value }) => [type, Number(value)]));
			const read = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? 0;

			offset = Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute')) - bucket;
			known.set(bucket, offset);
		}

		return offset;
	};
}

function getOffset(time: number, timeZone: string): number {
	const reader = readers.get(timeZone) ?? createOffsetReader(timeZone);

	readers.set(timeZone, reader);

	return reader(time);
}

/** Что показывают часы пояса, без него часы браузера. */
export function toWallTime(date: Date, timeZone: string | undefined): WallTime {
	return timeZone === undefined
		? Date.UTC(
			date.getFullYear(),
			date.getMonth(),
			date.getDate(),
			date.getHours(),
			date.getMinutes(),
			date.getSeconds(),
			date.getMilliseconds()
		)
		: date.getTime() + getOffset(date.getTime(), timeZone);
}

/**
 * Момент, в который часы пояса показывают это время. Как у `Date`: время, которое весной перескочили,
 * сдвигается вперёд, а из двух одинаковых осенью берётся первое.
 */
export function fromWallTime(wall: WallTime, timeZone: string | undefined): Date {
	if (timeZone === undefined) {
		const date = new Date(wall);

		return createDate(
			date.getUTCFullYear(),
			date.getUTCMonth(),
			date.getUTCDate(),
			date.getUTCHours(),
			date.getUTCMinutes(),
			date.getUTCSeconds()
		);
	}

	const early = wall - getOffset(wall - dayMs, timeZone);
	const late = wall - getOffset(wall + dayMs, timeZone);
	const isLate = early + getOffset(early, timeZone) !== wall && late + getOffset(late, timeZone) === wall;

	return new Date(isLate ? late : early);
}

/** Полночь дня, который выбрали в календаре. */
export const toWallDay = (date: Date): WallTime => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

/** День времени на стене местной датой, как в календаре. */
export const toLocalDay = (wall: WallTime): Date => fromWallTime(Math.floor(wall / dayMs) * dayMs, undefined);
