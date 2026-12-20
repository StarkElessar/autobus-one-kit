import type { ListEntry } from '../list';

import { formatMinutes, setMinutes } from './date-text';

const minutesInDay = 24 * 60;

const toEntry = (minutes: number): ListEntry => ({ id: minutes, text: formatMinutes(minutes), item: null });

/** Чем дольше, тем грубее: точность до пяти минут нужна только в пределах часа. */
function getGrowingStep(minutes: number): number {
	const hours = minutes / 60;

	return hours < 1 ? 5 : hours < 4 ? 10 : hours < 10 ? 30 : 60;
}

/** Кратные шагу числа от `min` до `max` вместе с самим `min`. Без `step` шаг растёт. */
export function getDurations({ min, max, step }: { min: number; max: number; step?: number | undefined }): ListEntry[] {
	const entries: ListEntry[] = [];
	let next = min;

	while (next <= max) {
		entries.push(toEntry(next));

		// по эту сторону нуля шаг задаёт начало отрезка, по ту его конец
		const size = Math.max(1, step ?? getGrowingStep(next < 0 ? -next - 1 : next));

		next = (Math.floor(next / size) + 1) * size;
	}

	return entries;
}

/** Время этого дня от полуночи. Часа, который весной перескочили, в списке нет. */
export function getDayTimes(day: Date, step: number): ListEntry[] {
	return getDurations({ min: 0, max: minutesInDay - 1, step }).filter(({ id }) => setMinutes(day, Number(id)));
}

/** Пункт, ближайший к этому времени. Из двух одинаково близких берётся ранний. */
export function findNearest(entries: ListEntry[], minutes: number | null): number | null {
	const distance = ({ id }: ListEntry) => Math.abs(Number(id) - (minutes ?? 0));

	return minutes === null || entries.length === 0
		? null
		: Number(entries.reduce((best, entry) => distance(entry) < distance(best) ? entry : best).id);
}
