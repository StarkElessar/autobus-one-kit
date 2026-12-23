/** Чем измеряется дата в поле: днём, месяцем или годом. Так же называются уровни календаря. */
export const DateUnit = {
	Day: 'day',
	Month: 'month',
	Year: 'year'
} as const;

export type DateUnit = typeof DateUnit[keyof typeof DateUnit];

export interface DateLimits {
	min?: Date | undefined;
	max?: Date | undefined;
}

const daysInWeek = 7;
/** Столько месяцев и лет стоит в одной строке календаря. */
export const unitsInRow = 4;

/** Местная дата по частям. `new Date(26, 0, 1)` дал бы 1926 год, а здесь 26-й. */
export function createDate(year: number, month: number, day = 1, hours = 0, minutes = 0, seconds = 0): Date {
	const date = new Date(2000, 0, 1);

	date.setFullYear(year, month, day);
	date.setHours(hours, minutes, seconds, 0);

	return date;
}

/** Дата числом без времени: 19 декабря 2026 это `20261219`, `202612` или `2026`. Перевод часов такому сравнению не мешает. */
export function toUnitNumber(date: Date, unit: DateUnit): number {
	const year = date.getFullYear();
	const month = year * 100 + date.getMonth() + 1;

	return { [DateUnit.Day]: month * 100 + date.getDate(), [DateUnit.Month]: month, [DateUnit.Year]: year }[unit];
}

const toMinutes = (date: Date) => Math.floor(date.getTime() / 60_000);

export function isSame(first: Date | null, second: Date | null, unit: DateUnit): boolean {
	return first !== null && second !== null && toUnitNumber(first, unit) === toUnitNumber(second, unit);
}

/** Одна и та же минута: секунд в полях не видно. */
export function isSameMinute(first: Date | null, second: Date | null): boolean {
	return first !== null && second !== null && toMinutes(first) === toMinutes(second);
}

/** Попадает ли в границы минута. */
export function isWithinMinutes(date: Date, { min, max }: DateLimits): boolean {
	return (!min || toMinutes(date) >= toMinutes(min)) && (!max || toMinutes(date) <= toMinutes(max));
}

/** Попадает ли день, месяц или год в границы хотя бы частью. */
export function isWithin(date: Date, { min, max }: DateLimits, unit: DateUnit): boolean {
	const value = toUnitNumber(date, unit);

	return (!min || value >= toUnitNumber(min, unit)) && (!max || value <= toUnitNumber(max, unit));
}

export function startOf(date: Date, unit: DateUnit): Date {
	return createDate(
		date.getFullYear(),
		unit === DateUnit.Year ? 0 : date.getMonth(),
		unit === DateUnit.Day ? date.getDate() : 1
	);
}

/** Последняя секунда дня, месяца или года. */
export function endOf(date: Date, unit: DateUnit): Date {
	const start = startOf(date, unit);
	const next = unit === DateUnit.Day ? addDays(start, 1) : addMonths(start, unit === DateUnit.Month ? 1 : 12);

	// от следующего начала: при переводе часов в полночь 23:59:59 бывает дважды
	return new Date(next.getTime() - 1000);
}

export function addDays(date: Date, count: number): Date {
	return createDate(date.getFullYear(), date.getMonth(), date.getDate() + count);
}

/** 31 января и один месяц это конец февраля, а не начало марта. */
export function addMonths(date: Date, count: number): Date {
	const month = date.getMonth() + count;
	const lastDay = createDate(date.getFullYear(), month + 1, 0).getDate();

	return createDate(date.getFullYear(), month, Math.min(date.getDate(), lastDay));
}

/** Сколько дней прошло с понедельника. */
export const getWeekday = (date: Date) => (date.getDay() + 6) % daysInWeek;

/** Шесть недель с понедельника, вместе с днями соседних месяцев: высота календаря не прыгает. */
export function getMonthDays(date: Date): Date[] {
	const first = startOf(date, DateUnit.Month);

	return Array.from({ length: daysInWeek * 6 }, (_, index) => addDays(first, index - getWeekday(first)));
}

/** Номер недели по ISO: первая та, в которой первый четверг года. */
export function getWeekNumber(date: Date): number {
	const thursday = addDays(date, 3 - getWeekday(date));
	// через UTC: в местном времени бывают сутки в 23 часа
	const days = (Date.UTC(thursday.getFullYear(), thursday.getMonth(), thursday.getDate())
		- Date.UTC(thursday.getFullYear(), 0, 1)) / 86_400_000;

	return Math.floor(days / daysInWeek) + 1;
}

/** Куда клавиша ведёт в календаре. `null`: клавиша не для него. */
export function moveDate(date: Date, key: string, unit: DateUnit, shift: boolean): Date | null {
	const monthsInUnit = unit === DateUnit.Year ? 12 : 1;
	const isDay = unit === DateUnit.Day;
	const move = (count: number) => isDay ? addDays(date, count) : addMonths(date, count * monthsInUnit);

	/** Номер в строке или в наборе, которые обходят Home и End, и последний номер там. */
	const [index, last] = {
		[DateUnit.Day]: [getWeekday(date), daysInWeek - 1] as const,
		[DateUnit.Month]: [date.getMonth(), 11] as const,
		[DateUnit.Year]: [date.getFullYear() % 10, 9] as const
	}[unit];
	const row = isDay ? daysInWeek : unitsInRow;
	const monthsInPage = { [DateUnit.Day]: shift ? 12 : 1, [DateUnit.Month]: 12, [DateUnit.Year]: 120 }[unit];

	switch (key) {
		case 'ArrowLeft': return move(-1);
		case 'ArrowRight': return move(1);
		case 'ArrowUp': return move(-row);
		case 'ArrowDown': return move(row);
		case 'Home': return move(-index);
		case 'End': return move(last - index);
		case 'PageUp': return addMonths(date, -monthsInPage);
		case 'PageDown': return addMonths(date, monthsInPage);
		default: return null;
	}
}

/** Границы, если страница не задала свои. */
const defaultLimits = { min: createDate(1900, 0), max: createDate(2099, 11, 31, 23, 59) };

export function withDefaultLimits({ min = defaultLimits.min, max = defaultLimits.max }: DateLimits) {
	return { min, max };
}

/** Ближайшая дата в границах. */
export function clampDate(date: Date, { min, max }: { min: Date; max: Date }): Date {
	const last = isWithin(date, { max }, DateUnit.Day) ? date : max;

	return isWithin(last, { min }, DateUnit.Day) ? last : min;
}
