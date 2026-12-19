import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from 'vitest';

const manifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '../package.json'), 'utf8')) as {
	imports: Record<string, string>;
	exports: Record<string, string>;
};

test('алиасы не ведут на .tsx: такие Vite не включает в предсборку, и в dev-режиме проекта поля не работают', () => {
	const paths = [...Object.values(manifest.imports), ...Object.values(manifest.exports)];

	expect(paths.filter((path) => path.endsWith('.tsx'))).toEqual([]);
});
