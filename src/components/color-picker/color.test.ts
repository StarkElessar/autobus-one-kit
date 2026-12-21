import { describe, expect, test } from 'vitest';

import { defaultPalette, hexToRgb, hsvToRgb, rgbToHex, rgbToHsv, toHex } from './color';

const extraColors = [
	'#010203', '#123456', '#abcdef', '#f0e1d2', '#4b0082',
	'#ff69b4', '#2e8b57', '#8a2be2', '#d2691e', '#0f3d5a'
];

describe('toHex', () => {
	test.each([
		['#abc', '#aabbcc'],
		['abc', '#aabbcc'],
		['#ABC', '#aabbcc'],
		['#a1b2c3', '#a1b2c3'],
		['a1b2c3', '#a1b2c3'],
		['#A1B2C3', '#a1b2c3'],
		['  #abc  ', '#aabbcc'],
		['\tff00aa\n', '#ff00aa'],
		['#fff', '#ffffff'],
		['000', '#000000']
	])('CP-2: %s -> %s', (text, expected) => {
		expect(toHex(text)).toBe(expected);
	});

	test.each([
		['', null],
		[null, null],
		[undefined, null],
		['red', null],
		['#12', null],
		['#1234', null],
		['rgba(0, 0, 0, 1)', null],
		['#12345', null],
		['#1234567', null],
		['##fff', null],
		['#fff #000', null],
		['  ', null]
	])('CP-2: неверное «%s» -> null', (text, expected) => {
		expect(toHex(text)).toBe(expected);
	});
});

describe('преобразования цвета', () => {
	test.each([...defaultPalette, ...extraColors])('CP-2: круговой путь %s', (hex) => {
		const back = rgbToHex(hsvToRgb(rgbToHsv(hexToRgb(hex))));

		expect(back).toBe(hex);
	});

	test('CP-2: rgbToHex округляет и зажимает каналы', () => {
		expect(rgbToHex({ r: -10, g: 127.6, b: 300 })).toBe('#0080ff');
		expect(rgbToHex({ r: 0, g: 0, b: 0 })).toBe('#000000');
	});

	test.each([
		[0, 0, 0],
		[127, 127, 127],
		[255, 255, 255],
		[195, 195, 195]
	])('CP-2: серый %i, %i, %i даёт s = 0', (r, g, b) => {
		expect(rgbToHsv({ r, g, b }).s).toBe(0);
	});

	test.each([
		[{ r: 255, g: 0, b: 0 }, 0],
		[{ r: 0, g: 255, b: 0 }, 120],
		[{ r: 0, g: 0, b: 255 }, 240]
	])('CP-2: чистый оттенок %o даёт h = %i', (rgb, expected) => {
		const hsv = rgbToHsv(rgb);

		expect(hsv.h).toBe(expected);
		expect(hsvToRgb(hsv)).toEqual(rgb);
	});

	test('CP-2: 360 градусов возвращается как 0', () => {
		expect(rgbToHsv(hexToRgb('#ff0000')).h).toBe(0);
		expect(rgbToHsv(hsvToRgb({ h: 360, s: 1, v: 1 })).h).toBe(0);
	});
});
