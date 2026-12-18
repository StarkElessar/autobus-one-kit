import { maskitoTransform } from '@maskito/core';
import { expect, test } from 'vitest';

import { patternMask } from './masks';

/** Что останется от текста, если ввести его в поле с маской. */
const typed = (pattern: string, text: string) => maskitoTransform(text, patternMask(pattern));

test.each([
	['0', '7', 'a'],
	['L', 'q', '7'],
	['L', 'Q', 'ж'],
	['A', 'z', 'ж'],
	['A', '5', '-'],
	['&', 'ж', ' '],
	['&', '%', '\t']
])('знак %s пропускает %s и не пропускает %j', (pattern, allowed, rejected) => {
	expect(typed(pattern, allowed)).toBe(allowed);
	expect(typed(pattern, rejected)).toBe('');
});

test('текст длиннее маски обрезан', () => {
	expect(typed('000', '12345')).toBe('123');
});
