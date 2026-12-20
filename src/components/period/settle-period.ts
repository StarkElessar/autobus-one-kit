import { addMonths, type DateLimits, DateUnit, endOf, startOf, toUnitNumber, withDefaultLimits } from '#internal/date/date';
import { getMinutes, setMinutes } from '#internal/date/date-text';

/** Что выбирают в полях периода. */
export const PeriodKind = {
	Day: 'day',
	Month: 'month',
	Year: 'year',
	DateTime: 'date-time',
	Time: 'time'
} as const;

export type PeriodKind = typeof PeriodKind[keyof typeof PeriodKind];

export interface PeriodValue {
	from: Date | null;
	to: Date | null;
}

export type PeriodEnd = keyof PeriodValue;

export const otherEnd = { from: 'to', to: 'from' } as const;

export interface PeriodRules extends DateLimits {
	kind: PeriodKind;
	maxYears: number | undefined;
}

const monthsInUnit = { [PeriodKind.Month]: 1, [PeriodKind.Year]: 12 };

const isMonthOrYear = (kind: PeriodKind): kind is keyof typeof monthsInUnit => kind in monthsInUnit;

/** Чем сравнивают концы периода: времени суток не мешает день, дню время. */
function toNumber(date: Date, kind: PeriodKind): number {
	switch (kind) {
		case PeriodKind.Time: return getMinutes(date);
		case PeriodKind.DateTime: return Math.floor(date.getTime() / 60_000);
		default: return toUnitNumber(date, kind);
	}
}

export function isSamePeriodEnd(first: Date | null, second: Date | null, kind: PeriodKind): boolean {
	return first === second || (first !== null && second !== null && toNumber(first, kind) === toNumber(second, kind));
}

/** Самая дальняя дата, до которой период ещё не длиннее разрешённого. */
function getFarthest(anchor: Date, end: PeriodEnd, maxYears: number, { kind, ...rules }: PeriodRules): Date {
	const direction = end === 'to' ? 1 : -1;
	// год с января это по декабрь, а не по следующий январь
	const months = maxYears * 12 - (isMonthOrYear(kind) ? monthsInUnit[kind] : 0);
	const day = addMonths(anchor, months * direction);
	const limits = withDefaultLimits(rules);
	const date = kind === PeriodKind.DateTime ? setMinutes(day, getMinutes(anchor)) ?? day : day;
	const farthest = date > limits.max ? limits.max : date < limits.min ? limits.min : date;

	return kind === PeriodKind.DateTime ? farthest : startOf(farthest, DateUnit.Day);
}

/** Второй конец периода после того, как `anchor` изменился. */
function getSecond(anchor: Date, second: Date | null, end: PeriodEnd, rules: PeriodRules): Date | null {
	const { kind, maxYears } = rules;
	const farthest = maxYears === undefined || kind === PeriodKind.Time ? null : getFarthest(anchor, end, maxYears, rules);

	if (!second) {
		return farthest;
	}

	const isAfter = (first: Date, last: Date) => end === 'to'
		? toNumber(first, kind) > toNumber(last, kind)
		: toNumber(first, kind) < toNumber(last, kind);

	if (isAfter(anchor, second)) {
		return kind === PeriodKind.Time ? setMinutes(second, getMinutes(anchor)) ?? second : anchor;
	}

	return farthest && isAfter(second, farthest) ? farthest : second;
}

/**
 * Период после правки одного конца: второй подтягивается к нему.
 * `isBlank` отвечает, пуст ли текст в поле: неверный текст тоже даёт `null`, но заменять его нельзя.
 */
export function settlePeriod(
	period: PeriodValue,
	changed: PeriodEnd,
	rules: PeriodRules,
	isBlank: (end: PeriodEnd) => boolean
): PeriodValue {
	// очищенное поле заполняется от второго
	const anchorEnd = period[changed] === null ? otherEnd[changed] : changed;
	const end = otherEnd[anchorEnd];
	const anchor = period[anchorEnd];
	const second = period[end];
	const settled = anchor && (second !== null || isBlank(end)) ? getSecond(anchor, second, end, rules) : second;
	const [from, to] = end === 'to' ? [anchor, settled] : [settled, anchor];

	return isMonthOrYear(rules.kind)
		? { from: from && startOf(from, rules.kind), to: to && endOf(to, rules.kind) }
		: { from, to };
}
