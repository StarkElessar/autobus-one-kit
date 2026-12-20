import { createDate } from './date';

interface DateNames {
	/** `19 декабря 2026 г.` */
	formatLong: (date: Date) => string;
	/** `суббота, 19 декабря 2026 г.` */
	formatFull: (date: Date) => string;
	/** С понедельника: `пн` и `понедельник`. */
	weekdays: { short: string; long: string }[];
	/** `янв`, `фев` и дальше. */
	shortMonths: string[];
}

const namesByLocale = new Map<string, DateNames>();

function createDateNames(locale: string): DateNames {
	const create = (options: Intl.DateTimeFormatOptions) => {
		// календарь и цифры кита одни для всех языков: сетка считается по григорианскому
		const format = new Intl.DateTimeFormat(locale, { calendar: 'gregory', numberingSystem: 'latn', ...options });

		return (date: Date) => format.format(date);
	};

	const months = Array.from({ length: 12 }, (_, month) => createDate(2000, month));
	// 1 января 2024 года это понедельник
	const days = Array.from({ length: 7 }, (_, day) => createDate(2024, 0, day + 1));
	const formatShort = create({ weekday: 'short' });
	const formatLong = create({ weekday: 'long' });
	// Intl пишет «февр.» и «сент.», а «июн» и «июл» у французов одинаковы
	const cut = months.map(create({ month: 'long' })).map((name) => name.slice(0, 3));

	return {
		formatLong: create({ day: 'numeric', month: 'long', year: 'numeric' }),
		formatFull: create({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
		weekdays: days.map((day) => ({ short: formatShort(day), long: formatLong(day) })),
		shortMonths: new Set(cut).size === months.length ? cut : months.map(create({ month: 'short' }))
	};
}

/** Названия на языке приложения. Создавать `Intl.DateTimeFormat` на каждый день сетки дорого. */
export function getDateNames(locale: string): DateNames {
	const names = namesByLocale.get(locale) ?? createDateNames(locale);

	namesByLocale.set(locale, names);

	return names;
}
