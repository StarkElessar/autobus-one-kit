import { toWallTime, type WallTime } from './wall-time';

/** Время события на стене. Бесконечность: этого края у события нет. */
export interface EventSpan {
	start: WallTime;
	end: WallTime;
}

/** Серверы пишут вместо пустой даты 0001 и 9999 год: таких событий не бывает, край считается пустым. */
export function toEventDate(date: Date | null | undefined): Date | null {
	const year = date?.getFullYear() ?? NaN;

	return date && year >= 1900 && year < 2100 ? date : null;
}

export function toEventSpan(start: Date | null, end: Date | null, timeZone: string | undefined): EventSpan {
	return {
		start: start ? toWallTime(start, timeZone) : -Infinity,
		end: end ? toWallTime(end, timeZone) : Infinity
	};
}
