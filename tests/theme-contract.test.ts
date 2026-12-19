import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from 'vitest';

const tokensFile = 'src/styles/tokens.css';
const classicFile = 'src/styles/themes/classic.css';
const probeFile = '.storybook/themes/probe.css';

/** Базовые токены: их обязана задать любая тема, остальное кит выводит сам. */
const baseTokens = [
	'--autobus-color-surface',
	'--autobus-color-on-surface',
	'--autobus-color-text',
	'--autobus-color-placeholder',
	'--autobus-color-border',
	'--autobus-color-field-focus',
	'--autobus-color-base',
	'--autobus-color-on-base',
	'--autobus-color-primary',
	'--autobus-color-on-primary',
	'--autobus-color-selected',
	'--autobus-color-on-selected',
	'--autobus-color-error',
	'--autobus-color-success',
	'--autobus-color-warning',
	'--autobus-color-info',
	'--autobus-color-panel',
	'--autobus-color-panel-hover',
	'--autobus-color-backdrop',
	'--autobus-font-family',
	'--autobus-font-size',
	'--autobus-line-height',
	'--autobus-radius',
	'--autobus-control-height',
	'--autobus-space',
	'--autobus-check-size',
	'--autobus-check-radius',
	'--autobus-field-label-width',
	'--autobus-shadow-panel',
	'--autobus-window-layer'
];

/** Имена токенов, которые файл объявляет. Использования внутри var() сюда не попадают. */
const declaredTokens = (file: string): string[] => {
	const css = readFileSync(resolve(import.meta.dirname, '..', file), 'utf8');

	return [...css.matchAll(/^\s*(--autobus-[\w-]+)\s*:/gm)].flatMap((match) => match[1] ?? []);
};

test('tokens.css объявляет все базовые токены', () => {
	expect(declaredTokens(tokensFile)).toEqual(expect.arrayContaining(baseTokens));
});

test.each([classicFile, probeFile])('%s задаёт все базовые токены', (file) => {
	expect(declaredTokens(file)).toEqual(expect.arrayContaining(baseTokens));
});

test.each([classicFile, probeFile])('%s не содержит неизвестных токенов', (file) => {
	const known = new Set(declaredTokens(tokensFile));

	expect(declaredTokens(file).filter((name) => !known.has(name))).toEqual([]);
});

test('проверочная тема задаёт только базовые токены, остальное выводят формулы', () => {
	expect([...declaredTokens(probeFile)].sort()).toEqual([...baseTokens].sort());
});
