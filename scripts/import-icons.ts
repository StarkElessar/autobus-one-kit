/**
 * Добавляет иконки в кит: `pnpm icons:import save trash`.
 * Имена берутся из каталога Kendo SVG Icons, уже добавленные иконки остаются.
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { SVGIcon } from '@progress/kendo-svg-icons';
import * as kendoIcons from '@progress/kendo-svg-icons';

import { convertIcon } from './convert-icon.ts';

const iconsDir = resolve(import.meta.dirname, '../src/icons');
const fileSuffix = '-icon.ts';

const toVariable = (name: string): string => `${name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())}Icon`;

const names = process.argv.slice(2);

if (names.length === 0 || names.some((name) => !/^[a-z\d]+(-[a-z\d]+)*$/.test(name))) {
	throw new Error('Укажите имена иконок в kebab-case: pnpm icons:import save trash');
}

const findIcon = (name: string): SVGIcon => {
	const icon = (kendoIcons as Record<string, SVGIcon | undefined>)[toVariable(name)];

	if (!icon) {
		throw new Error(`Иконка ${name} не найдена`);
	}

	return icon;
};

// сначала готовим все: из-за опечатки в одном имени не останется половина файлов
const icons = names.map((name) => ({ name, ...convertIcon(findIcon(name)) }));

for (const { name, viewBox, path } of icons) {
	writeFileSync(
		join(iconsDir, `${name}${fileSuffix}`),
		[
			'import type { IconDefinition } from \'./icon-definition\';',
			'',
			`export const ${toVariable(name)}: IconDefinition = {`,
			`\tviewBox: '${viewBox}',`,
			`\tpath: '${path}'`,
			'};',
			''
		].join('\n')
	);
}

const allNames = readdirSync(iconsDir)
	.filter((file) => file.endsWith(fileSuffix))
	.map((file) => file.slice(0, -fileSuffix.length));

const iconExports = allNames.map((name) => ({ from: `./${name}-icon`, what: `{ ${toVariable(name)} }` }));

// порядок по пути, иначе после каждого импорта ругается линтер
const exportLines = [...iconExports, { from: './icon-definition', what: 'type { IconDefinition }' }]
	.sort((a, b) => a.from.localeCompare(b.from))
	.map(({ from, what }) => `export ${what} from '${from}';`);

writeFileSync(join(iconsDir, 'index.ts'), `${exportLines.join('\n')}\n`);

process.stdout.write(`Записано: ${names.join(', ')}. Всего в ките: ${String(allNames.length)}\n`);
