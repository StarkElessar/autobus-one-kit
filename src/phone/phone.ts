import metadata from 'libphonenumber-js/metadata.min.json';
import {
	AsYouType,
	type CountryCode,
	getCountries,
	getCountryCallingCode,
	parsePhoneNumberFromString
} from 'libphonenumber-js/min';

/** Код страны из двух букв: `ru`, `ae`. */
export type PhoneCountry = Lowercase<CountryCode>;

export interface PhoneReading {
	/** `+79123456789`. Пустая строка, если цифр нет. */
	number: string;
	country: PhoneCountry;
	/** Подходит ли длина стране. */
	possible: boolean;
}

const toLibrary = (country: PhoneCountry) => country.toUpperCase() as CountryCode;
const fromLibrary = (country: CountryCode) => country.toLowerCase() as PhoneCountry;

/** Цифры и плюс, если он стоит первым. */
const clean = (text: string) => (/^\D*\+/.test(text) ? '+' : '') + text.replace(/\D/g, '');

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
	const callingCode = typing.getCallingCode();

	if (country) {
		return fromLibrary(country);
	}

	// код общий для нескольких стран, а цифр пока мало
	const [main] = callingCode ? metadata.country_calling_codes[callingCode] ?? [] : [];

	return main && callingCode !== getCountryCallingCode(toLibrary(selected)) ? fromLibrary(main) : selected;
};

/** Читает номер в любой записи, недописанный тоже. Номер без плюса относится к стране `selected`. */
export function readPhone(text: string, selected: PhoneCountry): PhoneReading {
	const typed = clean(text);

	if (!/\d/.test(typed)) {
		return { number: '', country: selected, possible: false };
	}

	const read = (number: string): PhoneReading => ({
		number,
		country: getCountry(number, selected),
		possible: isPossible(number)
	});

	if (typed.startsWith('+')) {
		return read(typed);
	}

	const typing = new AsYouType(toLibrary(selected));

	typing.input(typed);

	const national = read(typing.getNumberValue() ?? '');
	// код страны набрали без плюса
	const international = read(`+${typed}`);

	return !national.possible && international.possible ? international : national;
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
	return withDashes(new AsYouType(toLibrary(country)).input(clean(text)));
}

/** Первый номер из вставленного текста: цифры и плюс. Пустая строка, если номера нет. */
export function extractPhone(text: string): string {
	return clean(/(?:\+[\s(]*)?\d[\d\s().\u2010-\u2014-]*/.exec(text)?.[0] ?? '');
}

/** Меняет код страны, остальные цифры оставляет. */
export function changeCountry(text: string, from: PhoneCountry, to: PhoneCountry): string {
	const { number, country } = readPhone(text, from);
	const code = `+${getCountryCallingCode(toLibrary(country))}`;

	return number && `+${getCountryCallingCode(toLibrary(to))}${number.slice(number.startsWith(code) ? code.length : 1)}`;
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
