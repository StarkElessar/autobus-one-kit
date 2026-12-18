import { maskitoTransform } from '@maskito/core';
import { expect, test } from 'vitest';

import { fitsMask, patternMask } from './masks';

/** Что останется от текста, если ввести его в поле с маской. */
const typed = (pattern: string, text: string) => maskitoTransform(text, patternMask(pattern));

test.each([
	['0', '7', 'a'],
	['L', 'q', '7'],
	['L', 'Q', 'ж'],
	['A', 'z', 'ж'],
	['A', '5', '-'],
	['&', 'ж', ' '],
	['&', '%', '\t'],
	['&', 'é', '😀']
])('знак %s пропускает %s и не пропускает %j', (pattern, allowed, rejected) => {
	expect(typed(pattern, allowed)).toBe(allowed);
	expect(typed(pattern, rejected)).toBe('');
});

test('текст длиннее маски обрезан', () => {
	expect(typed('000', '12345')).toBe('123');
});

test('знак # пропускает цифру, плюс и минус', () => {
	expect(typed('###', '+-5')).toBe('+-5');
	expect(typed('#', 'a')).toBe('');
});

test('знаки Kendo 9, ?, a, C значат то же, что 0, L, A, &', () => {
	expect(patternMask('9?aC').mask).toEqual(patternMask('0LA&').mask);
});

test('остальные знаки стоят как есть, обратная косая черта делает знак маски обычным', () => {
	expect(typed('\\0-00', '12')).toBe('0-12');
	expect(typed('+7 (000)', '912')).toBe('+7 (912)');
	expect(typed('0\\\\0', '12')).toBe('1\\2');
});

test('обратная косая черта в конце маски стоит как есть', () => {
	expect(typed('0\\', '1')).toBe('1\\');
});

test.each([
	['00-000/A', '', true],
	['00-000/A', '12-3', true],
	['00-000/A', '12-345/A', true],
	['00-000/A', '12345', false],
	['000000000', '1234567890', false],
	['000000000', '12a', false],
	['&&', '😀', false],
	['\\0-00', '0-1', true],
	['\\0-00', '1-1', false]
])('маска %s, текст %j подходит: %s', (pattern, text, fits) => {
	expect(fitsMask(patternMask(pattern), text)).toBe(fits);
});
