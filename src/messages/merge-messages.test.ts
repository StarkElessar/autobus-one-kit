import { expect, test } from 'vitest';

import { builtInMessages } from './built-in-messages';
import { kitMessageKeys } from './kit-messages';
import { mergeMessages } from './merge-messages';

const getPlaceholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();

test.each(kitMessageKeys)('встроенный текст %s: оба языка заполнены, подстановки одни и те же', (key) => {
	const { en, ru } = builtInMessages[key];

	expect(en).not.toBe('');
	expect(ru).not.toBe('');
	expect(getPlaceholders(en)).toEqual(getPlaceholders(ru));
});

test('без словарей остаются встроенные тексты', () => {
	expect(mergeMessages([])).toEqual(builtInMessages);
});

test('словарь добавляет язык, остальные переводы и ключи на месте', () => {
	const merged = mergeMessages([{ noData: { tr: 'Veri yok' } }]);

	expect(merged.noData).toEqual({ en: 'No data', ru: 'Нет данных', tr: 'Veri yok' });
	expect(merged.close).toEqual(builtInMessages.close);
});

test('следующий словарь важнее', () => {
	const common = { noData: { en: 'Empty', tr: 'Veri yok' } };
	const site = { noData: { en: 'Nothing' } };

	expect(mergeMessages([common, site]).noData).toEqual({ en: 'Nothing', ru: 'Нет данных', tr: 'Veri yok' });
	expect(mergeMessages([site, common]).noData['en']).toBe('Empty');
});

test('сменился русский текст: прежние переводы не остаются', () => {
	const common = { noData: { tr: 'Veri yok' } };

	expect(mergeMessages([common, { noData: { ru: 'Заказов нет' } }]).noData).toEqual({ ru: 'Заказов нет' });
	expect(mergeMessages([common, { noData: { ru: 'Заказов нет', en: 'No orders' } }]).noData)
		.toEqual({ ru: 'Заказов нет', en: 'No orders' });
});

test('русский текст тот же: переводы остаются', () => {
	expect(mergeMessages([{ noData: { ru: 'Нет данных', tr: 'Veri yok' } }]).noData)
		.toEqual({ en: 'No data', ru: 'Нет данных', tr: 'Veri yok' });
});

test('незаполненный перевод не затирает прежний', () => {
	expect(mergeMessages([{ noData: { en: '', ru: '' } }]).noData).toEqual(builtInMessages.noData);
});
