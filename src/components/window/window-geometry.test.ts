import { expect, test } from 'vitest';

import { keepReachable, type Rect, resizeWindow, type WindowEdge } from './window-geometry';

const screen = { width: 1000, height: 700 };
const getMinHeight = () => 100;
const start: Rect = { x: 100, y: 50, width: 400, height: 300 };

test.each<[WindowEdge, Rect]>([
	['e', { x: 100, y: 50, width: 410, height: 300 }],
	['w', { x: 110, y: 50, width: 390, height: 300 }],
	['s', { x: 100, y: 50, width: 400, height: 320 }],
	['n', { x: 100, y: 70, width: 400, height: 280 }],
	['se', { x: 100, y: 50, width: 410, height: 320 }],
	['nw', { x: 110, y: 70, width: 390, height: 280 }],
	['ne', { x: 100, y: 70, width: 410, height: 280 }],
	['sw', { x: 110, y: 50, width: 390, height: 320 }]
])('WN-6: за «%s» двигается только эта сторона', (edge, expected) => {
	expect(resizeWindow(start, edge, { x: 10, y: 20 }, screen, getMinHeight)).toEqual(expected);
});

test.each<[WindowEdge, { x: number; y: number }, Rect]>([
	['se', { x: -900, y: -900 }, { x: 100, y: 50, width: 120, height: 100 }],
	['nw', { x: 900, y: 900 }, { x: 380, y: 250, width: 120, height: 100 }],
	['se', { x: 5000, y: 5000 }, { x: 100, y: 50, width: 1000, height: 700 }],
	['nw', { x: -5000, y: -5000 }, { x: -500, y: 0, width: 1000, height: 350 }]
])('WN-6: не меньше минимального и не больше экрана, «%s»', (edge, delta, expected) => {
	expect(resizeWindow(start, edge, delta, screen, getMinHeight)).toEqual(expected);
});

test('WN-6: наименьшая высота берётся для новой ширины, экран ниже неё сильнее', () => {
	const resize = (screenHeight: number) => resizeWindow(
		start,
		'se',
		{ x: -200, y: -900 },
		{ width: 1000, height: screenHeight },
		(width) => width === 200 ? 180 : 100
	);

	expect(resize(700)).toEqual({ x: 100, y: 50, width: 200, height: 180 });
	expect(resize(150).height).toBe(150);
});

test('WN-6: высота считается для ширины, которую окно на самом деле примет', () => {
	expect(resizeWindow(start, 'se', { x: -900, y: -900 }, screen, (width) => width)).toMatchObject({ width: 120, height: 120 });
});

test.each([
	[{ x: 100, y: 50 }, { x: 100, y: 50 }],
	[{ x: -900, y: -30 }, { x: -280, y: 0 }],
	[{ x: 5000, y: 5000 }, { x: 880, y: 652 }]
])('WN-5: из %o за шапку можно взяться', (point, expected) => {
	expect(keepReachable(point, start, screen)).toEqual(expected);
});

test('WN-5: на экране ниже шапки окно стоит у верхнего края', () => {
	expect(keepReachable({ x: 0, y: 30 }, start, { width: 300, height: 20 })).toEqual({ x: 0, y: 0 });
});
