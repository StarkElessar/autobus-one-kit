import metadata from 'libphonenumber-js/metadata.min.json';
import {
	AsYouType,
	type CountryCode,
	getCountries,
	getCountryCallingCode,
	parsePhoneNumberFromString
} from 'libphonenumber-js/min';

import { cleanPhone, hasExtraDigits } from './phone-text';

/** Код страны из двух букв: `ru`, `ae`. */
export type PhoneCountry = Lowercase<CountryCode>;

export interface PhoneReading {
	/** `+79123456789`. Пустая строка, если цифр нет. */
	number: string;
	country: PhoneCountry;
	/** Подходит ли длина стране. Вместе с добавочным не подходит никогда. */
	possible: boolean;
}

const toLibrary = (country: PhoneCountry) => country.toUpperCase() as CountryCode;
const fromLibrary = (country: CountryCode) => country.toLowerCase() as PhoneCountry;

/** Набирает номер в стране: как он выглядит и что значит. */
const typeNumber = (typed: string, country: PhoneCountry) => {
	const typing = new AsYouType(toLibrary(country));

	try {
		return { text: typing.input(typed), number: typing.getNumberValue() ?? '' };
	}
	catch {
		// на нескольких коротких номерах библиотека падает, например на «09» в Кабо-Верде
		return { text: typed, number: typed.startsWith('+') ? typed : callingCode(country) + typed };
	}
};

const isPossible = (number: string) => {
	const parsed = parsePhoneNumberFromString(number);

	// 14 цифр у кода 7 бывают только в служебных номерах 8 10 800
	return parsed?.number === number && parsed.isPossible()
		&& (parsed.countryCallingCode !== '7' || parsed.nationalNumber.length === 10);
};

const getCountry = (number: string, selected: PhoneCountry): PhoneCountry => {
	const typing = new AsYouType();

	typing.input(number);

	const country = typing.getCountry();
	const code = typing.getCallingCode();

	if (country) {
		return fromLibrary(country);
	}

	// код общий для нескольких стран, а цифр пока мало
	const [main] = code ? metadata.country_calling_codes[code] ?? [] : [];

	return main && code !== getCountryCallingCode(toLibrary(selected)) ? fromLibrary(main) : selected;
};

/** Читает номер в любой записи, недописанный тоже. Номер без плюса относится к стране `selected`. */
export function readPhone(text: string, selected: PhoneCountry): PhoneReading {
	const typed = cleanPhone(text);

	if (!/\d/.test(typed)) {
		return { number: '', country: selected, possible: false };
	}

	const read = (number: string): PhoneReading => ({
		number,
		country: getCountry(number, selected),
		possible: !hasExtraDigits(text) && isPossible(number)
	});

	if (typed.startsWith('+')) {
		return read(typed);
	}

	const national = read(typeNumber(typed, selected).number);
	// код страны набрали без плюса
	const international = read(`+${typed}`);

	if (national.possible || international.possible) {
		return national.possible ? national : international;
	}

	// первые цифры похожи на чужой код: из-за «7» флаг на миг стал бы казахстанским
	return { ...national, country: selected };
}

/** `null`, если длина не подходит стране. */
export function parsePhone(value: string, defaultCountry: PhoneCountry = 'ru'): { number: string; country: PhoneCountry } | null {
	const { number, country, possible } = readPhone(value, defaultCountry);

	return possible ? { number, country } : null;
}

/** Библиотека ставит в российских номерах с кодом пробелы, а привычны дефисы. */
const withDashes = (text: string) => text
	.replace(/^(\+?7 \d{3} \d{3}) (\d{1,2})$/, '$1-$2')
	.replace(/^(\+?7 \d{3} \d{3}) (\d{2}) (\d{1,2})$/, '$1-$2-$3');

/** `79123456789` превращает в `+7 912 345-67-89`. Что не разобрал, возвращает как было. */
export function formatPhone(value: string): string {
	const { number, possible } = readPhone(value, 'ru');

	return possible ? formatTyping(number, 'ru') : value;
}

/** Текст по ходу набора, в той записи, в какой его набирают. */
export function formatTyping(text: string, country: PhoneCountry): string {
	return withDashes(typeNumber(cleanPhone(text), country).text);
}

/** `+375` */
export function callingCode(country: PhoneCountry): string {
	return `+${getCountryCallingCode(toLibrary(country))}`;
}

/** Меняет код страны, остальные цифры оставляет. */
export function changeCountry(text: string, from: PhoneCountry, to: PhoneCountry): string {
	const { number, country } = readPhone(text, from);
	const code = callingCode(country);

	return number && callingCode(to) + number.slice(number.startsWith(code) ? code.length : 1);
}

export interface PhoneCountryInfo {
	code: PhoneCountry;
	/** На языке приложения. */
	name: string;
	englishName: string;
	callingCode: string;
}

/** Все страны по алфавиту. */
export function phoneCountries(locale: string): PhoneCountryInfo[] {
	const names = new Intl.DisplayNames([locale], { type: 'region' });
	const englishNames = new Intl.DisplayNames(['en'], { type: 'region' });
	const { compare } = new Intl.Collator(locale);

	return getCountries()
		.map((code) => ({
			code: fromLibrary(code),
			name: names.of(code) ?? code,
			englishName: englishNames.of(code) ?? code,
			callingCode: getCountryCallingCode(code)
		}))
		.sort((a, b) => compare(a.name, b.name));
}
