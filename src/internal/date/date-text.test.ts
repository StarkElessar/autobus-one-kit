import { afterEach, expect, test, vi } from 'vitest';

import { createDate, DateUnit } from './date';
import {
	formatDate,
	formatDateTime,
	formatMinutes,
	formatTime,
	parseDate,
	parseDateTime,
	parseMinutes,
	parseTime
} from './date-text';

const today = createDate(2026, 11, 19, 9, 5);

afterEach(() => {
	vi.unstubAllEnvs();
});

test.each([
	'01.02.2026',
	'1.2.2026',
	'01.02.26',
	'01022026',
	'010226',
	'01,02,2026',
	'01-02-2026',
	'01/02/2026',
	'01 02 2026',
	' 01.02.2026 ',
	'01. 02. 2026',
	'2026-02-01',
	'01.02.2026 10:30',
	'01.02.2026, 10:30:15',
	'01022026 1030'
])('дата: %j это 1 февраля 2026', (text) => {
	expect(parseDate(text, { today })).toEqual(createDate(2026, 1, 1));
});

test.each([
	'29.02.2025',
	'31.02.2026',
	'30022026',
	'13/13/2026',
	'00.01.2026',
	'1.2',
	'5',
	'0102',
	'01.02.202',
	'01.02.0026',
	'abc',
	'1 февраля',
	'01.02.2026 25:00',
	'01.02.2026 утром',
	'01.02.2026.',
	''
])('дата: %j не читается', (text) => {
	expect(parseDate(text, { today })).toBeNull();
});

test('високосный день читается', () => {
	expect(parseDate('29.02.2024', { today })).toEqual(createDate(2024, 1, 29));
});

test.each([
	['01.01.46', 2046],
	['01.01.47', 1947],
	['01.01.99', 1999],
	['01.01.00', 2000]
])('год из двух цифр: до 20 лет вперёд это двухтысячные: %s', (text, year) => {
	expect(parseDate(text, { today })?.getFullYear()).toBe(year);
});

test('граница века: в 2085 году «02» это 2102', () => {
	expect(parseDate('01.01.02', { today: createDate(2085, 0, 1) })?.getFullYear()).toBe(2102);
	expect(parseDate('01.01.06', { today: createDate(2085, 0, 1) })?.getFullYear()).toBe(2006);
});

test.each([
	'март 2025',
	'Март 2025',
	'марта 2025',
	'мар 2025',
	'мар. 2025',
	'март 25',
	'03.2025',
	'3.2025',
	'03/25',
	'032025',
	'2025-03',
	'15.03.2025'
])('месяц: %j это март 2025', (text) => {
	expect(parseDate(text, { today, unit: DateUnit.Month })).toEqual(createDate(2025, 2, 1));
});

test.each(['ма 2025', 'ию 2025', 'мартобрь 2025', 'м 2025', '13.2025', 'март', '2025', '0325', ''])('месяц: %j не читается', (text) => {
	expect(parseDate(text, { today, unit: DateUnit.Month })).toBeNull();
});

test('месяц на языке приложения и по-русски', () => {
	expect(parseDate('March 2025', { today, unit: DateUnit.Month, locale: 'en' })).toEqual(createDate(2025, 2, 1));
	expect(parseDate('март 2025', { today, unit: DateUnit.Month, locale: 'en' })).toEqual(createDate(2025, 2, 1));
});

test.each([['май 2025', 4], ['мая 2025', 4], ['июнь 2025', 5], ['июля 2025', 6], ['сентября 2025', 8]])('месяц: %s', (text, month) => {
	expect(parseDate(text, { today, unit: DateUnit.Month })?.getMonth()).toBe(month);
});

test('год', () => {
	expect(parseDate('2025', { today, unit: DateUnit.Year })).toEqual(createDate(2025, 0, 1));
	expect(parseDate('25', { today, unit: DateUnit.Year })).toEqual(createDate(2025, 0, 1));
	expect(parseDate('15.03.2025', { today, unit: DateUnit.Year })).toEqual(createDate(2025, 0, 1));
	expect(parseDate('202', { today, unit: DateUnit.Year })).toBeNull();
});

test.each([
	['9', 540],
	['09', 540],
	['930', 570],
	['0930', 570],
	['9:30', 570],
	['09.30', 570],
	['9-30', 570],
	['09 30', 570],
	['09:30:59', 570],
	[' 9:30 ', 570],
	['0:00', 0],
	['23:59', 1439]
])('время: %j это %i минут', (text, minutes) => {
	expect(parseTime(text)).toBe(minutes);
});

test.each(['24:00', '2400', '9:3', '9:60', '960', '9:', ':30', '-9:00', '12345', 'аб', ''])('время: %j не читается', (text) => {
	expect(parseTime(text)).toBeNull();
});

test.each([
	['01.02.2026 10:30', 10, 30],
	['01.02.2026, 10:30', 10, 30],
	['01.02.2026 1030', 10, 30],
	['01022026 1030', 10, 30],
	['01022026 10:30', 10, 30],
	['010226 930', 9, 30],
	['01 02 2026 10 30', 10, 30],
	['2026-02-01T10:30', 10, 30],
	['01.02.26 9', 9, 0],
	['01.02.2026', 0, 0],
	['01022026', 0, 0]
])('дата и время: %j', (text, hours, minutes) => {
	expect(parseDateTime(text, { today, day: today })).toEqual(createDate(2026, 1, 1, hours, minutes));
});

test('одно время значит день, который уже стоит в поле', () => {
	for (const text of ['10:30', '1030']) {
		expect(parseDateTime(text, { today, day: createDate(2025, 4, 1, 8) })).toEqual(createDate(2025, 4, 1, 10, 30));
	}

	expect(parseDateTime('9', { today, day: createDate(2025, 4, 1, 8) })).toEqual(createDate(2025, 4, 1, 9));
});

test('время, которое весной перескочили часы, не читается', () => {
	vi.stubEnv('TZ', 'Europe/Berlin');
	expect(parseDateTime('29.03.2026 02:30', { today, day: today })).toBeNull();
	expect(parseDateTime('29.03.2026 03:30', { today, day: today })?.getHours()).toBe(3);
	// а день, в котором нет полуночи, читается
	vi.stubEnv('TZ', 'America/Santiago');
	expect(parseDateTime('06.09.2026', { today, day: today })?.getDate()).toBe(6);
});

test.each([
	'01.02.2026 25:00',
	'31.02.2026 10:30',
	'10.12',
	'01.02.2026 10:30 утра',
	''
])('дата и время: %j не читается', (text) => {
	expect(parseDateTime(text, { today, day: today })).toBeNull();
});

test.each([
	['25:30', 1530],
	['100:00', 6000],
	['1000:00', 60_000],
	['2530', 1530],
	['10000', 6000],
	['130', 90],
	['5', 300],
	['-1:30', -90],
	['−1:30', -90],
	['0:05', 5]
])('длительность: %j это %i минут', (text, minutes) => {
	expect(parseMinutes(text)).toBe(minutes);
});

test.each(['1:5', '1:60', '--1:30', '1:30:15', 'час', '-', ''])('длительность: %j не читается', (text) => {
	expect(parseMinutes(text)).toBeNull();
});

test('показ', () => {
	expect(formatDate(createDate(2026, 1, 1))).toBe('01.02.2026');
	expect(formatDate(createDate(2026, 1, 1), { unit: DateUnit.Month })).toBe('Февраль 2026');
	expect(formatDate(createDate(2026, 1, 1), { unit: DateUnit.Month, locale: 'en' })).toBe('February 2026');
	expect(formatDate(createDate(2026, 1, 1), { unit: DateUnit.Year })).toBe('2026');
	expect(formatTime(createDate(2026, 1, 1, 9, 5))).toBe('09:05');
	expect(formatDateTime(createDate(2026, 1, 1, 9, 5))).toBe('01.02.2026 09:05');
	expect(formatMinutes(1530)).toBe('25:30');
	expect(formatMinutes(-90)).toBe('-01:30');
	expect(formatMinutes(6000)).toBe('100:00');
	expect(formatMinutes(0)).toBe('00:00');
});

test('показанное читается обратно', () => {
	for (let month = 0; month < 12; month++) {
		const date = createDate(2025, month, 1);

		for (const unit of [DateUnit.Day, DateUnit.Month]) {
			for (const locale of ['ru', 'en', 'tr', 'th', 'fa', 'ja', 'zh', 'vi']) {
				expect(parseDate(formatDate(date, { unit, locale }), { today, unit, locale })).toEqual(date);
			}
		}
	}
});
