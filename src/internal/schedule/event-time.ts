import { formatDate, formatMinutes } from '../date/date-text';

import { dayMs, minuteMs, toLocalDay, toWallTime, type WallTime } from './wall-time';

const unknown = '…';

const getDay = (wall: WallTime) => Math.floor(wall / dayMs);
/** Мимо `Date`: в поясе браузера такого времени в день перевода часов может не быть. */
const formatClock = (wall: WallTime) => formatMinutes(Math.floor((wall - getDay(wall) * dayMs) / minuteMs));

/** Время события строкой: в один день только часы, иначе с датами. */
export function formatEventTime(start: Date | null, end: Date | null, timeZone: string | undefined): string {
	if (!start && !end) {
		return '';
	}

	const [from, to] = [start && toWallTime(start, timeZone), end && toWallTime(end, timeZone)];
	const isOneDay = from !== null && to !== null && getDay(from) === getDay(to);

	return [from, to]
		.map((wall) => {
			if (wall === null) {
				return unknown;
			}

			return isOneDay ? formatClock(wall) : `${formatDate(toLocalDay(wall))} ${formatClock(wall)}`;
		})
		.join(' - ');
}
