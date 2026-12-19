import { expect, test } from 'vitest';

import {
	commitNumber,
	countFraction,
	defaultNumberFormat,
	formatNumber,
	parsePastedNumber,
	parseShownNumber,
	roundNumber,
	stepNumber
} from './number';

test.each([
	['1 234,56', '1234.56'],
	['1234.56', '1234.56'],
	['1,234.56', '1234.56'],
	['1.234,56', '1234.56'],
	['1234,56 руб', '1234.56'],
	['1234,56 EUR', '1234.56'],
	['1 234', '1234'],
	['1\u00a0234,56', '1234.56'],
	['1\u202f234,56', '1234.56'],
	['12 34', '1234'],
	['цена 5 из 7', '5']
])('вставка: из %j берётся %s', (text, expected) => {
	expect(parsePastedNumber(text)).toBe(expected);
});

test.each([
	['1,234', '1.234'],
	['1.234', '1.234'],
	['1.234.567', '1234567'],
	['1,234,567', '1234567'],
	['1.234.567,89', '1234567.89'],
	['Итого 1234,56.', '1234.56'],
	[',5', '0.5'],
	['-.5', '-0.5'],
	['цена ,50 руб', '0.50'],
	['цена -,50', '-0.50'],
	['1 234 ,56', '1234.56'],
	['руб.500', '500'],
	['руб. 500', '500']
])('вставка: точка и запятая в %j дают %s', (text, expected) => {
	expect(parsePastedNumber(text)).toBe(expected);
});

test.each([
	['-5', '-5'],
	['− 5', '-5'],
	['–5', '-5'],
	['Остаток: - 5', '-5'],
	['цена -5', '-5'],
	['Сумма - 500', '500'],
	['Сумма — 500', '500'],
	['АБ-500', '500'],
	['10-20', '10']
])('вставка: минус и тире в %j дают %s', (text, expected) => {
	expect(parsePastedNumber(text)).toBe(expected);
});

test.each([
	['1 234,56\t7 890,12', '1234.56'],
	['1 234,56\r\n7 890,12', '1234.56'],
	['1 234,56\r\n', '1234.56'],
	['Итого\t- 500,00', '-500.00']
])('вставка: из ячеек таблицы %j берётся первое число %s', (text, expected) => {
	expect(parsePastedNumber(text)).toBe(expected);
});

test.each(['', ' ', '-', 'цена', '.', '1,23457E+11', '1,23457E-11', '2.5e6', '1,234.56, 7,890.12'])('вставка: в %j числа нет', (text) => {
	expect(parsePastedNumber(text)).toBeNull();
});

test.each([
	[5, 0],
	[12.75, 2],
	[-0.5, 1],
	[1e-7, 7],
	[1.5e-7, 8],
	[1e21, 0],
	[1.5e21, 0]
])('у числа %d знаков после запятой %d', (value, expected) => {
	expect(countFraction(value)).toBe(expected);
});

test.each([
	[1.005, 2, 1.01],
	[-1.005, 2, -1.01],
	[12.7, 0, 13],
	[0.5, 0, 1],
	[-0.5, 0, -1],
	[1.004, 2, 1],
	[1e-7, 2, 0],
	[5e-7, 6, 0.000001],
	[0.1 + 0.2, 2, 0.3],
	[1234.5, 2, 1234.5],
	[1e308, 2, 1e308]
])('округление %d до %d знаков даёт %d', (value, decimals, expected) => {
	expect(roundNumber(value, decimals)).toBe(expected);
});

test.each([-0.4, -0])('округление %d даёт ноль без минуса', (value) => {
	expect(roundNumber(value, 0)).toBe(0);
});

test.each([
	[99.996, { decimals: 2, max: 100 }, 100],
	[100.004, { decimals: 2, max: 100 }, 100],
	[0.4, { decimals: 0, min: 1 }, 1],
	[150, { decimals: 0, min: 0, max: 100 }, 100],
	[-5, { decimals: 0, min: 0, max: 100 }, 0],
	[0.6, { decimals: 0, max: 0.8 }, 0.8],
	[12.345, { decimals: 2 }, 12.35]
])('фиксация %d с настройками %o даёт %d', (value, options, expected) => {
	expect(commitNumber(value, options)).toBe(expected);
});

test('пустое поле остаётся пустым, даже если задана граница', () => {
	expect(commitNumber(null, { decimals: 0, min: 1 })).toBeNull();
});

test.each([
	[0.2, 0.1, {}, 0.3],
	[0.3, -0.1, {}, 0.2],
	[1.25, 0.5, {}, 1.75],
	[1, 0.25, {}, 1.25],
	[0.1, -0.1, {}, 0],
	[null, 1, {}, 1],
	[null, 1, { min: 10 }, 10],
	[10, 1, { max: 10 }, 10],
	[9.5, 1, { max: 10 }, 10],
	[0, -1, { min: 0 }, 0]
])('шаг от %s на %d с границами %o даёт %d', (value, delta, limits, expected) => {
	expect(stepNumber(value, delta, limits)).toBe(expected);
});

test.each([
	[1234.5, 2, '1\u00a0234,50'],
	[1234567, 0, '1\u00a0234\u00a0567'],
	[-123456.7, 0, '-123\u00a0456,7'],
	[999, 0, '999'],
	[-999, 2, '-999,00'],
	[12.7, 0, '12,7'],
	[0, 2, '0,00'],
	[-0, 0, '0'],
	[1234.56789, 2, '1\u00a0234,56789'],
	[1e-7, 0, '0,0000001'],
	[1.5e-7, 0, '0,00000015'],
	[1e-21, 0, '0,000000000000000000001'],
	[1.5e21, 0, '1\u00a0500\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000']
])('показ %d, знаков не меньше %d: %j', (value, minFraction, expected) => {
	expect(formatNumber(value, { minFraction, grouping: true, format: defaultNumberFormat })).toBe(expected);
});

test('показ без пробелов между тысячами', () => {
	expect(formatNumber(1234567.5, { minFraction: 2, grouping: false, format: defaultNumberFormat })).toBe('1234567,50');
});

test.each([
	[{ group: ',', decimal: '.' }, '1,234,567.50'],
	[{ group: '$&', decimal: '.' }, '1$&234$&567.50']
])('показ со знаками приложения %o: %s', (format, expected) => {
	expect(formatNumber(1234567.5, { minFraction: 2, grouping: true, format })).toBe(expected);
});

test.each([
	['1\u00a0234,50', 1234.5],
	['-12', -12],
	['0,', 0],
	[',5', 0.5],
	['-0', 0],
	['', null],
	['-', null],
	['-,', null]
])('текст поля %j это число %j', (text, expected) => {
	expect(parseShownNumber(text, defaultNumberFormat)).toBe(expected);
});

test('текст поля со знаками приложения', () => {
	expect(parseShownNumber('1,234,567.5', { group: ',', decimal: '.' })).toBe(1234567.5);
});
