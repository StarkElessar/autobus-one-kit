import { expect, test } from 'vitest';

import { convertIcon } from './convert-icon.ts';

const icon = (content: string, viewBox = '0 0 512 512') => ({ name: 'save', content, viewBox });

test('достаёт контур и viewBox', () => {
	expect(convertIcon(icon('<path d="M2 2.5L-3 4z" />', '0 0 16 16'))).toEqual({ viewBox: '0 0 16 16', path: 'M2 2.5L-3 4z' });
});

test.each([
	['два контура', icon('<path d="M1 1z" /><path d="M2 2z" />')],
	['контур с лишним атрибутом', icon('<path d="M1 1z" fill="red" />')],
	['кавычка в контуре', icon('<path d="M1 1z\'" />')],
	['посторонние символы в viewBox', icon('<path d="M1 1z" />', '0 0 1\'')]
])('отклоняет иконку: %s', (_, value) => {
	expect(() => convertIcon(value)).toThrow('save');
});
