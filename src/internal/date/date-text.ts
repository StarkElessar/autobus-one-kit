import { createDate, DateUnit, startOf } from './date';

/** Между частями даты: точка, запятая, дефис, косая черта или пробел. */
const separator = String.raw`(?:\s*[.,/-]\s*|\s+)`;
const yearPart = String.raw`(\d{4}|\d{2})`;

/** День впереди или запись `2026-02-01`, за ними может идти время. */
const dayPatterns = [String.raw`(\d{1,2})${separator}(\d{1,2})${separator}${yearPart}`, String.raw`(\d{2})(\d{2})${yearPart}`];
const timeAfter = String.raw`(?:(?:\s*,\s*|\s+|T)(\S.*))?`;
const dayFirst = dayPatterns.map((pattern) => new RegExp(`^${pattern}${timeAfter}$`));
const yearFirst = new RegExp(String.raw`^(\d{4})-(\d{1,2})-(\d{1,2})${timeAfter}$`);

const monthFirst = [new RegExp(`^(\\d{1,2})${separator}${yearPart}$`), /^(\d{2})(\d{4})$/];
const monthName = /^(\S.*?)\.?\s+(\d{4}|\d{2})$/;

const timePattern = /^(\d{1,2})(?:(?:\s*[:.,-]\s*|\s+)(\d{2})(?::\d{2})?)?$/;
const compactTime = /^(\d{1,2})(\d{2})$/;

/** Год из двух цифр: до 20 лет вперёд это ближайший век, дальше прошлый. Год `0026` это опечатка. */
function readYear(text: string, today: Date): number | null {
	if (text.length === 4) {
		return text.startsWith('0') ? null : Number(text);
	}

	const latest = today.getFullYear() + 20;
	const year = Math.floor(latest / 100) * 100 + Number(text);

	return year > latest ? year - 100 : year;
}

/** `null`, если такого дня нет. `month` от 1 до 12. */
function buildDate(yearText: string, month: number, day: number, today: Date): Date | null {
	const year = readYear(yearText, today);

	if (year === null) {
		return null;
	}

	const date = createDate(year, month - 1, day);

	// 31 февраля JavaScript превращает в начало марта
	return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

interface DateAndTime {
	date: Date;
	/** Текст после даты. */
	time: string | undefined;
}

function splitDateTime(text: string, today: Date): DateAndTime | null {
	for (const pattern of dayFirst) {
		const [, day, month, year, time] = pattern.exec(text) ?? [];
		const date = year === undefined ? null : buildDate(year, Number(month), Number(day), today);

		if (date) {
			return { date, time };
		}
	}

	const [, year, month, day, time] = yearFirst.exec(text) ?? [];
	const date = year === undefined ? null : buildDate(year, Number(month), Number(day), today);

	return date && { date, time };
}

const monthNames = new Map<string, string[][]>();

/** Названия каждого месяца: само по себе, «март», и после числа, «марта». */
function getMonthNames(locale: string): string[][] {
	let names = monthNames.get(locale);

	if (!names) {
		// у персидского языка и календарь свой
		const alone = new Intl.DateTimeFormat(locale, { calendar: 'gregory', month: 'long' });
		const afterDay = new Intl.DateTimeFormat(locale, { calendar: 'gregory', month: 'long', day: 'numeric' });

		names = Array.from(
			{ length: 12 },
			(_, month) => {
				const date = createDate(2000, month, 15);

				return [alone.format(date), afterDay.formatToParts(date).find(({ type }) => type === 'month')?.value ?? ''];
			}
		);
		monthNames.set(locale, names);
	}

	return names;
}

/** Номер месяца от 1 по названию или его началу от трёх букв, на языке приложения или по-русски. */
function findMonth(text: string, locale: string): number {
	for (const language of [locale, 'ru']) {
		const typed = text.toLocaleLowerCase(language);
		// японский март это «3月», там и одна цифра вместо названия значила бы месяц
		const isTyped = (name: string) => {
			const full = name.toLocaleLowerCase(language);

			return full === typed || /^\D{3,}$/.test(typed) && full.startsWith(typed);
		};
		const month = getMonthNames(language).findIndex((names) => names.some(isTyped));

		if (month >= 0) {
			return month + 1;
		}
	}

	return 0;
}

function parseMonth(text: string, today: Date, locale: string): Date | null {
	for (const pattern of monthFirst) {
		const [, month, year] = pattern.exec(text) ?? [];

		if (year !== undefined) {
			return buildDate(year, Number(month), 1, today);
		}
	}

	const [, name, year] = monthName.exec(text) ?? [];

	if (name !== undefined && year !== undefined) {
		return buildDate(year, findMonth(name, locale), 1, today);
	}

	const [, isoYear, isoMonth] = /^(\d{4})-(\d{1,2})$/.exec(text) ?? [];

	return isoYear === undefined ? null : buildDate(isoYear, Number(isoMonth), 1, today);
}

interface DateTextOptions {
	/** @default 'day' */
	unit?: DateUnit | undefined;
	/** На этом языке названия месяцев. */
	locale?: string | undefined;
}

interface ParseDateOptions extends DateTextOptions {
	/** От этого дня считается век у года из двух цифр. */
	today?: Date | undefined;
}

/** Дата из набранного или вставленного текста. Время после даты отбрасывается. `null`, если такой даты нет. */
export function parseDate(text: string, { unit = DateUnit.Day, locale = 'ru', today = new Date() }: ParseDateOptions = {}): Date | null {
	const trimmed = text.trim();
	const own = {
		[DateUnit.Day]: () => null,
		[DateUnit.Month]: () => parseMonth(trimmed, today, locale),
		[DateUnit.Year]: () => /^(\d{4}|\d{2})$/.test(trimmed) ? buildDate(trimmed, 1, 1, today) : null
	}[unit]();

	if (own) {
		return own;
	}

	const { date, time } = splitDateTime(trimmed, today) ?? {};

	return date && (time === undefined || parseTime(time) !== null) ? startOf(date, unit) : null;
}

/** Время суток в минутах: `9:30`, `0930`, `930`, `9`. Секунды отбрасываются. */
export function parseTime(text: string): number | null {
	const trimmed = text.trim();
	const [, hours, minutes = '0'] = timePattern.exec(trimmed) ?? compactTime.exec(trimmed) ?? [];

	return hours === undefined || Number(hours) > 23 || Number(minutes) > 59 ? null : Number(hours) * 60 + Number(minutes);
}

interface ParseDateTimeOptions extends Pick<ParseDateOptions, 'today'> {
	/** Если набрали одно время, день берётся отсюда. */
	day: Date;
}

/** Дата и время. Одна дата это полночь, одно время пишут слитно или через двоеточие: `10.12` похоже и на дату. */
export function parseDateTime(text: string, { day, today = new Date() }: ParseDateTimeOptions): Date | null {
	const trimmed = text.trim();
	const { date, time } = splitDateTime(trimmed, today) ?? (/^\d{1,2}(?::|\d{0,2}$)/.test(trimmed) ? { date: day, time: trimmed } : {});
	const minutes = time === undefined ? 0 : parseTime(time);

	return !date || minutes === null ? null : time === undefined ? startOf(date, DateUnit.Day) : setMinutes(date, minutes);
}

/** Сколько минут прошло с полуночи по часам на стене. */
export const getMinutes = (date: Date) => date.getHours() * 60 + date.getMinutes();

/** Тот же день с другим временем. `null`, если весной часы это время перескочили. */
export function setMinutes(date: Date, minutes: number): Date | null {
	const result = createDate(date.getFullYear(), date.getMonth(), date.getDate(), 0, minutes);

	return getMinutes(result) === minutes ? result : null;
}

/** Длительность в минутах: `25:30`, `2530`, `5` это пять часов. Бывает отрицательной. */
export function parseMinutes(text: string): number | null {
	const trimmed = text.trim();
	const [, minus, hours, minutes = '0'] = /^([-−–])?(\d+):(\d{2})$/.exec(trimmed)
		?? /^([-−–])?(\d+)(\d{2})$/.exec(trimmed)
		?? /^([-−–])?(\d{1,2})$/.exec(trimmed)
		?? [];

	if (hours === undefined || Number(minutes) > 59) {
		return null;
	}

	const total = Number(hours) * 60 + Number(minutes);

	return minus === undefined ? total : 0 - total;
}

const toTwoDigits = (value: number) => String(value).padStart(2, '0');

/** `25:30`, с нулём впереди: `01:30`. */
export function formatMinutes(total: number): string {
	const minutes = Math.abs(total);

	return `${total < 0 ? '-' : ''}${toTwoDigits(Math.floor(minutes / 60))}:${toTwoDigits(minutes % 60)}`;
}

/** Название месяца с большой буквы. */
export function getMonthName(date: Date, locale: string): string {
	const name = getMonthNames(locale)[date.getMonth()]?.[0] ?? '';

	return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

/** Дата как в поле: `19.12.2026`, `Декабрь 2026` или `2026`. */
export function formatDate(date: Date, { unit = DateUnit.Day, locale = 'ru' }: DateTextOptions = {}): string {
	const year = String(date.getFullYear()).padStart(4, '0');

	return {
		[DateUnit.Day]: () => `${toTwoDigits(date.getDate())}.${toTwoDigits(date.getMonth() + 1)}.${year}`,
		[DateUnit.Month]: () => `${getMonthName(date, locale)} ${year}`,
		[DateUnit.Year]: () => year
	}[unit]();
}

/** Время как в поле: `09:30`. */
export function formatTime(date: Date): string {
	return formatMinutes(getMinutes(date));
}

/** Дата и время как в поле: `19.12.2026 09:30`. */
export function formatDateTime(date: Date): string {
	return `${formatDate(date)} ${formatTime(date)}`;
}
