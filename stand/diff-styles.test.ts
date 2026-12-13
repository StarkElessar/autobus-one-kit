import { expect, test } from 'vitest';

import { diffStyles } from './diff-styles.ts';

test('одинаковые стили', () => {
	expect(diffStyles({ height: '29px' }, { height: '29px' })).toEqual([]);
});

test('расхождение называет свойство и оба значения', () => {
	expect(diffStyles({ height: '29px' }, { height: '32px' })).toEqual([{ property: 'height', reference: '29px', kit: '32px' }]);
});

test('свойство есть только у одной стороны', () => {
	expect(diffStyles({ iconSize: '16px' }, {})).toEqual([{ property: 'iconSize', reference: '16px', kit: 'нет' }]);
	expect(diffStyles({}, { iconSize: '16px' })).toEqual([{ property: 'iconSize', reference: 'нет', kit: '16px' }]);
});

test('цвет отличается не больше чем на 1 в канале', () => {
	expect(diffStyles({ color: '191,208,217,255' }, { color: '192,208,217,255' })).toEqual([]);
	expect(diffStyles({ color: '191,208,217,255' }, { color: '193,208,217,255' })).toHaveLength(1);
});

test('допуск в тени относится к цвету, но не к размеру', () => {
	const shadow = '63,126,163,128 0px 0px 0px 3px';

	expect(diffStyles({ boxShadow: shadow }, { boxShadow: '63,126,164,127 0px 0px 0px 3px' })).toEqual([]);
	expect(diffStyles({ boxShadow: shadow }, { boxShadow: '63,126,163,128 0px 0px 0px 4px' })).toHaveLength(1);
	expect(diffStyles({ boxShadow: shadow }, { boxShadow: 'none' })).toHaveLength(1);
});

test('прозрачный слой тени не виден, остальные сравниваются', () => {
	const ring = '190,18,60,255 0px 0px 0px 6px';

	expect(diffStyles({ boxShadow: 'none' }, { boxShadow: '0,0,0,0 0px 0px 0px 3px' })).toEqual([]);
	expect(diffStyles({ boxShadow: ring }, { boxShadow: `0,0,0,0 0px 0px 0px 3px, ${ring}` })).toEqual([]);
	expect(diffStyles({ boxShadow: 'none' }, { boxShadow: `0,0,0,0 0px 0px 0px 3px, ${ring}` })).toHaveLength(1);
});

test('прозрачная сторона рамки не прячет остальные', () => {
	expect(diffStyles({ borderColor: '0,0,0,0 255,0,0,255' }, { borderColor: '0,0,0,0 0,0,255,255' })).toHaveLength(1);
});

test('осознанное отличие пропускается, только пока значение кита то самое', () => {
	const accepted = { height: { kit: '30px', reason: 'решение владельца' } };

	expect(diffStyles({ height: '29px' }, { height: '30px' }, accepted)).toEqual([]);
	expect(diffStyles({ height: '29px' }, { height: '40px' }, accepted)).toHaveLength(1);
});
