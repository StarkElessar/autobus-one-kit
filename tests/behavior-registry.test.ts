import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from 'vitest';

const root = resolve(import.meta.dirname, '..');

const readAll = (pattern: string): string => globSync(pattern, { cwd: root })
	.filter((file) => !file.endsWith('_template.md'))
	.map((file) => readFileSync(resolve(root, file), 'utf8'))
	.join('\n');

const matches = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].flatMap((match) => match[1] ?? []);

test('у каждого правила реестра есть тест с его номером', () => {
	const rules = matches(readAll('docs/behavior/*.md'), /^\| ([A-Z]{2}-\d+[а-я]?) \|/gm);
	const tested = new Set(matches(readAll('src/**/*.test.{ts,tsx}'), /['"`]([A-Z]{2}-\d+[а-я]?): /g));

	expect(rules).not.toEqual([]);
	expect(rules.filter((rule) => !tested.has(rule))).toEqual([]);
});
