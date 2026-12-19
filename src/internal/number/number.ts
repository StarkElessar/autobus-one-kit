/** Столько цифр JavaScript хранит без искажений. */
export const maxDigits = 15;

/** Пробелы всех видов, кроме табуляции и перевода строки: те разделяют ячейки таблицы, а не тысячи. */
const spaces = /[^\S\t\r\n]+/g;

/** Дефис внутри «АБ-500» и «10-20» и тире в «Сумма - 500». В «цена -5» и `1,2E-11` это минус. */
const dash = /(?<=[\p{L}\d])(?<!\dE)[-−–]|(?<=[\p{L}\d][^\S\t\r\n]+)[-−–](?=[^\S\t\r\n])/giu;

/** Дробь без нуля: «,5» и «цена ,5». Знаки в «руб.500» и «1 234 ,56» сюда не относятся. */
const bareFraction = /(?<![\p{L}\d.,]|\d[^\S\t\r\n]+)[.,](?=\d)/gu;

/** Минус, число вместе с точками и запятыми, порядок из записи `1,2E+11`. */
const firstNumber = /([-−–])?(\d+(?:[.,]\d+)*)(E[-−–+]?\d)?/i;

/** Дробную часть отделяет точка. null, если непонятно, какой из знаков её отделяет. */
function normalizeSeparators(digits: string): string | null {
	const separators = digits.match(/[.,]/g) ?? [];
	const decimal = separators[separators.length - 1];
	const isRepeated = separators.filter((separator) => separator === decimal).length > 1;

	if (isRepeated) {
		return new Set(separators).size === 1 ? digits.replace(/[.,]/g, '') : null;
	}

	return digits.replace(/[.,]/g, (separator) => separator === decimal ? '.' : '');
}

/** Первое число из текста в виде `-1234.56`. null, если числа нет или прочитать его однозначно нельзя. */
export function parsePastedNumber(text: string): string | null {
	const match = firstNumber.exec(text.replace(dash, ';').replace(bareFraction, '0$&').replace(spaces, ''));
	const [, minus, digits, exponent] = match ?? [];
	const number = digits === undefined || exponent !== undefined ? null : normalizeSeparators(digits);

	return number !== null && minus !== undefined ? `-${number}` : number;
}

export interface NumberLimits {
	min?: number | undefined;
	max?: number | undefined;
}

/** Мантисса и порядок из записи числа: `1.5e-7` это `['1.5', -7]`. */
function splitExponent(value: number): [mantissa: string, exponent: number] {
	const [mantissa = '', exponent = '0'] = String(value).split('e');

	return [mantissa, Number(exponent)];
}

/** Переносит запятую в записи числа. Умножение дало бы `1.005 * 100 = 100.49999999999999`. */
function shiftDecimal(value: number, digits: number): number {
	const [mantissa, exponent] = splitExponent(value);

	return Number(`${mantissa}e${String(exponent + digits)}`);
}

function clampNumber(value: number, { min = -Infinity, max = Infinity }: NumberLimits): number {
	return Math.min(Math.max(value, min), max);
}

/** Сколько знаков после запятой у числа. */
export function countFraction(value: number): number {
	const [mantissa, exponent] = splitExponent(value);
	const fraction = mantissa.split('.')[1] ?? '';

	return Math.max(fraction.length - exponent, 0);
}

/** Половина округляется от нуля: `1.005` даёт `1.01`, `-1.005` даёт `-1.01`. */
export function roundNumber(value: number, decimals: number): number {
	const rounded = countFraction(value) <= decimals
		? value
		: Math.sign(value) * shiftDecimal(Math.round(shiftDecimal(Math.abs(value), decimals)), -decimals);

	// прибавленный ноль превращает -0 в 0
	return rounded + 0;
}

/** Число, которое поле отдаёт странице: сначала округление, потом границы. */
export function commitNumber(value: number | null, { decimals, ...limits }: NumberLimits & { decimals: number }): number | null {
	return value === null ? null : clampNumber(roundNumber(value, decimals), limits);
}

/** Шаг стрелкой. Из пустого поля счёт идёт от нуля. */
export function stepNumber(value: number | null, delta: number, limits: NumberLimits): number {
	const start = value ?? 0;
	const decimals = Math.max(countFraction(start), countFraction(delta));

	return clampNumber(roundNumber(start + delta, decimals), limits);
}

/** Знаки, которыми число показано в поле. */
export interface NumberFormat {
	group: string;
	decimal: string;
}

/** Тысячи разделяет неразрывный пробел. */
export const defaultNumberFormat: NumberFormat = { group: '\u00a0', decimal: ',' };

/** Называются так же, как пропсы `NumericInput`, и значат то же. */
export interface FormatNumberOptions {
	/** @default 0 */
	decimals?: number | undefined;
	/** @default true */
	grouping?: boolean | undefined;
	/** Настройку `KitProvider` функция не видит. По умолчанию `1 234,50`. */
	numberFormat?: NumberFormat | undefined;
}

/** Число так, как его показывает `NumericInput`. Дробных знаков не меньше `decimals`, а лишние знаки значения видны все. */
export function formatNumber(
	value: number,
	{ decimals = 0, grouping = true, numberFormat = defaultNumberFormat }: FormatNumberOptions = {}
): string {
	const [mantissa, exponent] = splitExponent(Math.abs(value));
	const [whole = '', fraction = ''] = mantissa.split('.');
	const fractionLength = countFraction(value);

	// без порядка: `1.5e-7` это `000000015`, из них после запятой восемь знаков
	const digits = `${whole}${fraction}`.padEnd(whole.length + exponent, '0').padStart(fractionLength + 1, '0');
	const wholeLength = digits.length - fractionLength;

	const shownWhole = digits.slice(0, wholeLength).replace(/\B(?=(?:\d{3})+$)/g, () => grouping ? numberFormat.group : '');
	const shownFraction = digits.slice(wholeLength).padEnd(decimals, '0');

	return `${value < 0 ? '-' : ''}${shownWhole}${shownFraction && numberFormat.decimal}${shownFraction}`;
}

/** Обратно к `formatNumber`: число из текста поля. null, если цифр в нём нет. */
export function parseShownNumber(text: string, { group, decimal }: NumberFormat): number | null {
	if (!/\d/.test(text)) {
		return null;
	}

	// прибавленный ноль превращает -0 в 0
	return Number(text.split(group).join('').replace(decimal, '.')) + 0;
}
