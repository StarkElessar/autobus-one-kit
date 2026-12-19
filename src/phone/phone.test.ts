import { expect, test, vi } from 'vitest';

import { changeCountry, formatPhone, formatTyping, parsePhone, phoneCountries, readPhone } from './index';
import { extractPhone } from './phone-text';

test.each([
	['79123456789', 'ru', '+79123456789', 'ru'],
	['89123456789', 'ru', '+79123456789', 'ru'],
	['9123456789', 'ru', '+79123456789', 'ru'],
	['+7 (912) 345-67-89', 'ru', '+79123456789', 'ru'],
	['77011234567', 'ru', '+77011234567', 'kz'],
	['375291234567', 'ru', '+375291234567', 'by'],
	['79123456789', 'us', '+79123456789', 'ru'],
	['0501234567', 'ae', '+971501234567', 'ae'],
	['88005553535', 'ru', '+78005553535', 'ru'],
	['+14165550123', 'ru', '+14165550123', 'ca']
] as const)('полный номер %s при стране %s', (text, selected, number, country) => {
	expect(readPhone(text, selected)).toEqual({ number, country, possible: true });
});

test.each([
	['+1', 'ru', '+1', 'us'],
	['+1202', 'ca', '+1202', 'ca'],
	['+7', 'kz', '+7', 'kz'],
	['+7', 'by', '+7', 'ru'],
	['+7701', 'ru', '+7701', 'kz'],
	['+375', 'ru', '+375', 'by'],
	['912', 'ru', '+7912', 'ru'],
	['7', 'ru', '+77', 'ru'],
	['8701', 'ru', '+7701', 'ru'],
	['8912', 'ru', '+7912', 'ru'],
	['37529123456789012', 'ru', '+737529123456789012', 'ru'],
	['+999123', 'ru', '+999123', 'ru'],
	['', 'ru', '', 'ru'],
	['+', 'ru', '', 'ru']
] as const)('неполный или неверный номер %s при стране %s', (text, selected, number, country) => {
	expect(readPhone(text, selected)).toEqual({ number, country, possible: false });
});

test('лишние цифры остаются, номер невозможен', () => {
	expect(readPhone('+791234567890123', 'ru')).toEqual({ number: '+791234567890123', country: 'ru', possible: false });
	expect(parsePhone('+791234567890123')).toBeNull();
	expect(parsePhone('+789123456789')).toBeNull();
});

test('parsePhone принимает любую запись', () => {
	expect(parsePhone('8 (912) 345-67-89')).toEqual({ number: '+79123456789', country: 'ru' });
	expect(parsePhone('+84901234567')).toEqual({ number: '+84901234567', country: 'vn' });
	expect(parsePhone('050 123 45 67', 'ae')).toEqual({ number: '+971501234567', country: 'ae' });
	expect(parsePhone('912')).toBeNull();
	expect(parsePhone('')).toBeNull();
});

test.each([
	['09', 'cv', '+23809'],
	['05', 'ws', '+68505']
] as const)('%s в стране %s: библиотека на нём падает, номер остаётся как набран', (text, country, number) => {
	expect(formatTyping(text, country)).toBe(text);
	expect(readPhone(text, country)).toEqual({ number, country, possible: false });
});

test('добавочный не приклеивается к номеру, даже если длина подошла бы стране', () => {
	const value = '+4930123456 доб. 12';

	expect(parsePhone('+4930123456')).toEqual({ number: '+4930123456', country: 'de' });
	expect(parsePhone(value)).toBeNull();
	expect(formatPhone(value)).toBe(value);
});

test.each([
	['тел. 89123456789 доб. 12', '89123456789'],
	['+7 (912) 345-67-89', '+79123456789'],
	['+ 7 912 345‑67‑89', '+79123456789'],
	['8.912.345.67.89, 8 800 555-35-35', '89123456789'],
	['моб.: +375 29 123-45-67 +7 912 345-67-89', '+375291234567'],
	['+', ''],
	['нет телефона', '']
])('из «%s» берётся первый номер', (text, expected) => {
	expect(extractPhone(text)).toBe(expected);
});

test.each([
	['+79123456789', 'ru', 'by', '+3759123456789'],
	['89123456789', 'ru', 'by', '+3759123456789'],
	['+7', 'ru', 'by', '+375'],
	['912', 'ru', 'by', '+375912'],
	['+999123', 'ru', 'by', '+375999123'],
	['', 'ru', 'by', '']
] as const)('смена страны: %s из %s в %s', (text, from, to, expected) => {
	expect(changeCountry(text, from, to)).toBe(expected);
});

test.each([
	['79123456789', '+7 912 345-67-89'],
	['+375291234567', '+375 29 123 45 67'],
	['+77011234567', '+7 701 123 4567'],
	['+791234567890123', '+791234567890123'],
	['912', '912'],
	['abc', 'abc'],
	['', '']
])('показ %s', (value, expected) => {
	expect(formatPhone(value)).toBe(expected);
});

test.each([
	['+79123456789', 'ru', '+7 912 345-67-89'],
	['+7912345678', 'ru', '+7 912 345-67-8'],
	['+7912345', 'ru', '+7 912 345'],
	['79123456789', 'ru', '7 912 345-67-89'],
	['89123456789', 'ru', '8 (912) 345-67-89'],
	['9123456789', 'ru', '912 345-67-89'],
	['+375291234567', 'ru', '+375 29 123 45 67'],
	['0501234567', 'ae', '050 123 4567'],
	['+', 'ru', '+'],
	['', 'ru', '']
] as const)('набор %s при стране %s', (text, country, expected) => {
	expect(formatTyping(text, country)).toBe(expected);
});

test('набор не теряет и не добавляет символы номера', () => {
	const keep = (text: string) => text.replace(/[^\d+]/g, '');

	for (const full of ['+791234567890123', '891234567890', '3752912345678', '+14165550123', '0501234567899', '+999123456']) {
		for (let length = 1; length <= full.length; length += 1) {
			const text = full.slice(0, length);

			expect(keep(formatTyping(text, 'ru'))).toBe(text);
			expect(keep(formatTyping(text, 'ae'))).toBe(text);
		}
	}
});

test('страны на языке приложения', () => {
	const countries = phoneCountries('ru');
	const names = countries.map(({ name }) => name);

	expect(countries.length).toBeGreaterThan(240);
	expect(countries.find(({ code }) => code === 'by')).toEqual({
		code: 'by',
		name: 'Беларусь',
		englishName: 'Belarus',
		callingCode: '375'
	});
	expect(names).toEqual([...names].sort(new Intl.Collator('ru').compare));
	expect(phoneCountries('en').find(({ code }) => code === 'by')?.name).toBe('Belarus');
});

test('код страны, которого нет в Intl, не роняет список', () => {
	vi.spyOn(Intl.DisplayNames.prototype, 'of').mockReturnValue(undefined);

	expect(phoneCountries('ru').find(({ code }) => code === 'by')).toMatchObject({ name: 'BY', englishName: 'BY' });
});
