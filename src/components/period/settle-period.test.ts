import { describe, expect, test } from 'vitest';

import { createDate, DateUnit, endOf } from '#internal/date/date';

import { type PeriodEnd, PeriodKind, type PeriodRules, type PeriodValue, settlePeriod } from './settle-period';

const day = createDate;
const year = (value: number) => createDate(value, 0);

const settle = (
	from: Date | null,
	to: Date | null,
	changed: PeriodEnd,
	rules: Partial<PeriodRules> = {},
	isBlank = () => true
): PeriodValue => settlePeriod({ from, to }, changed, { kind: PeriodKind.Day, maxYears: undefined, ...rules }, isBlank);

test('PR-2: второе поле подтягивается к тому, которое меняли', () => {
	const [early, late] = [day(2026, 1, 1), day(2026, 2, 8)];

	expect(settle(late, early, 'from')).toEqual({ from: late, to: late });
	expect(settle(late, early, 'to')).toEqual({ from: early, to: early });
	expect(settle(early, late, 'from')).toEqual({ from: early, to: late });
	expect(settle(early, null, 'from')).toEqual({ from: early, to: null });
	expect(settle(null, late, 'from')).toEqual({ from: null, to: late });
});

test('PR-2: день сравнивается без времени: конец дня от сервера остаётся', () => {
	const to = day(2026, 1, 1, 23, 59, 59);

	expect(settle(day(2026, 1, 1), to, 'from').to).toBe(to);
});

test('PR-2: дата со временем сравнивается до минуты', () => {
	const rules = { kind: PeriodKind.DateTime };
	const [early, late] = [day(2026, 1, 1, 10), day(2026, 1, 1, 10, 1)];

	expect(settle(late, early, 'from', rules)).toEqual({ from: late, to: late });
	expect(settle(early, late, 'from', rules)).toEqual({ from: early, to: late });
});

test('PR-2: у времени день свой', () => {
	const rules = { kind: PeriodKind.Time, maxYears: 1 };
	const from = day(2026, 1, 1, 22);

	expect(settle(from, day(2026, 1, 5, 6), 'from', rules)).toEqual({ from, to: day(2026, 1, 5, 22) });
	expect(settle(day(2026, 1, 5, 6), from, 'to', rules)).toEqual({ from: day(2026, 1, 5, 6), to: from });
	expect(settle(from, null, 'from', rules)).toEqual({ from, to: null });
});

test('PR-4: месяц и год заканчиваются последней секундой', () => {
	expect(settle(day(2026, 1), day(2026, 1), 'to', { kind: PeriodKind.Month }))
		.toEqual({ from: day(2026, 1), to: day(2026, 1, 28, 23, 59, 59) });
	expect(settle(day(2026, 4), day(2026, 1, 28, 23, 59, 59), 'from', { kind: PeriodKind.Month }))
		.toEqual({ from: day(2026, 4), to: endOf(day(2026, 4), DateUnit.Month) });
	// начало встаёт на первое число, хотя подтянулось к последнему
	expect(settle(day(2026, 4), day(2026, 1), 'to', { kind: PeriodKind.Month }).from).toEqual(day(2026, 1));
	expect(settle(year(2026), year(2027), 'from', { kind: PeriodKind.Year }))
		.toEqual({ from: year(2026), to: day(2027, 11, 31, 23, 59, 59) });
});

describe('PR-5: период не длиннее maxYears', () => {
	test.each([
		{
			name: 'день',
			kind: PeriodKind.Day,
			from: day(2025, 11, 19),
			to: day(2027, 0, 5),
			end: day(2026, 11, 19),
			start: day(2026, 0, 5)
		},
		{
			name: '29 февраля',
			kind: PeriodKind.Day,
			from: day(2024, 1, 29),
			to: day(2028, 1, 29),
			end: day(2025, 1, 28),
			start: day(2027, 1, 28)
		},
		{
			name: 'месяц',
			kind: PeriodKind.Month,
			from: day(2026, 2),
			to: endOf(day(2027, 11), DateUnit.Month),
			end: endOf(day(2027, 1), DateUnit.Month),
			start: day(2027, 0)
		},
		{
			name: 'год',
			kind: PeriodKind.Year,
			from: year(2024),
			to: endOf(year(2026), DateUnit.Year),
			end: endOf(year(2024), DateUnit.Year),
			start: year(2026)
		},
		{
			name: 'дата со временем',
			kind: PeriodKind.DateTime,
			from: day(2025, 11, 19, 10, 30),
			to: day(2026, 11, 19, 10, 31),
			end: day(2026, 11, 19, 10, 30),
			start: day(2025, 11, 19, 10, 31)
		}
	])('$name', ({ kind, from, to, end, start }) => {
		expect(settle(from, to, 'from', { kind, maxYears: 1 })).toEqual({ from, to: end });
		expect(settle(from, to, 'to', { kind, maxYears: 1 })).toEqual({ from: start, to });
		// ровно столько, сколько можно
		expect(settle(from, end, 'from', { kind, maxYears: 1 })).toEqual({ from, to: end });
	});
});

test('PR-6: пустое поле заполняется самой дальней датой', () => {
	const rules = { maxYears: 1 };

	expect(settle(day(2026, 1, 1), null, 'from', rules).to).toEqual(day(2027, 1, 1));
	expect(settle(null, day(2026, 1, 1), 'to', rules).from).toEqual(day(2025, 1, 1));
	// очистили само поле
	expect(settle(null, day(2026, 1, 1), 'from', rules).from).toEqual(day(2025, 1, 1));
	expect(settle(null, null, 'from', rules)).toEqual({ from: null, to: null });
});

test('PR-6: дальняя дата не выходит за границы страницы и кита', () => {
	const limits = { maxYears: 1, min: day(2026, 0, 10, 15), max: day(2026, 5, 10, 15) };

	expect(settle(day(2026, 1, 1), null, 'from', limits).to).toEqual(day(2026, 5, 10));
	expect(settle(null, day(2026, 1, 1), 'to', limits).from).toEqual(day(2026, 0, 10));
	expect(settle(day(2026, 1, 1), null, 'from', { ...limits, kind: PeriodKind.DateTime }).to).toEqual(limits.max);
	expect(settle(day(2099, 5, 1), null, 'from', { maxYears: 1 }).to).toEqual(day(2099, 11, 31));
});

test('PR-6: неверный текст не заменяется', () => {
	const period = { from: day(2026, 1, 1), to: null };
	const hasText = () => false;

	expect(settle(period.from, null, 'from', { maxYears: 1 }, hasText)).toEqual(period);
	expect(settle(period.from, null, 'to', { maxYears: 1 }, hasText)).toEqual(period);
});
