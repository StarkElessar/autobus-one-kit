/**
 * Переносит флаги стран из `intl-tel-input`: `pnpm flags:import`.
 * Картинки копирует как есть, положение каждого флага в них записывает в стили.
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve(import.meta.dirname, '../node_modules/intl-tel-input/dist');
const target = resolve(import.meta.dirname, '../src/components/phone-input');

const css = readFileSync(resolve(source, 'css/intlTelInput.css'), 'utf8');
const flags = [...css.matchAll(/\.iti__([a-z]{2})\s*\{\s*--iti-flag-offset:\s*-?(\d+)/g)];
const count = /--iti-flag-count:\s*(\d+)/.exec(css)?.[1];

if (flags.length === 0 || String(flags.length) !== count) {
	throw new Error('Разметка флагов в intl-tel-input изменилась, поправьте scripts/import-flags.ts');
}

for (const file of ['flags.webp', 'flags@2x.webp']) {
	copyFileSync(resolve(source, 'img', file), resolve(target, file));
}

writeFileSync(
	resolve(target, 'flags.module.scss'),
	[
		'/* Создан командой `pnpm flags:import`, руками не править. Источник и лицензия картинок в NOTICE. */',
		'/* stylelint-disable declaration-property-unit-disallowed-list -- размер флага задаёт картинка */',
		'.flag {',
		'    flex-shrink: 0;',
		'',
		'    /* У страны без флага место остаётся пустым */',
		'    inline-size: 20px;',
		'    block-size: 15px;',
		'',
		'    background-image: image-set(url("./flags.webp") 1x, url("./flags@2x.webp") 2x);',
		'    background-repeat: no-repeat;',
		'    background-position: calc(var(--flag-index, -1) * -20px) 0;',
		`    background-size: ${String(flags.length * 20)}px 15px;`,
		'    box-shadow: 0 0 1px var(--autobus-color-on-surface);',
		...flags.flatMap(([, code, index]) => [
			'',
			`    &[data-country="${String(code)}"] {`,
			`        --flag-index: ${String(index)};`,
			'    }'
		]),
		'}',
		''
	].join('\n')
);
