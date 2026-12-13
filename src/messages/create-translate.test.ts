import { expect, test } from 'vitest';

import { createTranslate } from './create-translate';
import type { KitMessages } from './kit-messages';

const messages = {
	selectedOfTotal: { en: '{selected} of {total}' },
	noData: { en: '', ru: 'Пусто' }
};

test('перевод на язык словаря', () => {
	expect(createTranslate('en', messages)('selectedOfTotal', { selected: 2, total: 5 })).toBe('2 of 5');
});

test('en-US берёт текст en', () => {
	expect(createTranslate('en-US', messages)('selectedOfTotal', { selected: 2, total: 5 })).toBe('2 of 5');
});

test('точный язык важнее общего', () => {
	expect(createTranslate('en-US', { noData: { en: 'No data', 'en-US': 'Nothing' } })('noData')).toBe('Nothing');
});

test('пустой перевод заменяется русским из словаря', () => {
	expect(createTranslate('en', messages)('noData')).toBe('Пусто');
});

test('ключа нет в словаре: встроенный русский текст', () => {
	expect(createTranslate('en', {})('noData')).toBe('Нет данных');
});

test('без языка и словаря тексты встроенные', () => {
	expect(createTranslate()('selectedOfTotal', { selected: 0, total: 5 })).toBe('0 из 5');
});

test('значения подставляются буквально и один раз', () => {
	expect(createTranslate('ru', {})('selectedOfTotal', { selected: '{total}', total: '$&' })).toBe('{total} из $&');
});

test.each(['what', 'toString', '__proto__'])('неизвестная подстановка {%s} остаётся видимой', (name) => {
	expect(createTranslate('en', { noData: { en: `No {${name}}` } })('noData')).toBe(`No {${name}}`);
});

// язык может прийти из адреса страницы или cookie
test.each(['toString', 'constructor', '__proto__'])('язык %s не принимается за перевод', (locale) => {
	expect(createTranslate(locale, messages)('noData')).toBe('Пусто');
});

test('словарь и вызов типизированы', () => {
	const translate = createTranslate('ru', {});
	// @ts-expect-error нет такого ключа
	const typo: KitMessages = { noDta: { en: 'No data' } };

	// @ts-expect-error подстановка обязательна
	expect(translate('selectedOfTotal')).toBe('{selected} из {total}');
	// @ts-expect-error у текста нет подстановок
	expect(translate('noData', { total: 5 })).toBe('Нет данных');
	expect(typo).toBeDefined();
});
