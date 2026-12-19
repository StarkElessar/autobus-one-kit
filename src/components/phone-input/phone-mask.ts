import type { Mask } from '#internal/use-mask';
import { cleanPhone, extractPhone, hasExtraDigits } from '#phone/text';

/** Место в `text` сразу после символа номера с таким счётом. Пробелы и скобки не считаются. */
const findCaret = (text: string, count: number) => {
	let caret = 0;

	for (let left = count; left > 0 && caret < text.length; caret++) {
		if (/[\d+]/.test(text.charAt(caret))) {
			left--;
		}
	}

	return caret;
};

/** Только знаки, которые маска ставит сама. */
const isSeparator = (text: string) => /^[\s()-]*$/.test(text);

/** Расставляет пробелы и скобки, цифр не добавляет и не убирает. */
type Format = (text: string) => string;

/** Маска номера. Правила и страна меняются через `setFormat`: новый объект маски забыл бы, что отменять. */
export function createPhoneMask(initialFormat: Format): { mask: Mask; setFormat: (format: Format) => void } {
	let format = initialFormat;

	const mask: Mask = {
		mask: /^[^]*$/,
		preprocessors: [
			({ elementState: { value, selection: [from, to] }, data }, actionType) => {
				if (actionType === 'insert') {
					const isTyped = data.length === 1;
					// пустую вставку Maskito отменяет, текст и выделение остаются
					const picked = isTyped ? data.replace(/[^\d\s()+-]/, '') : extractPhone(data);
					// плюс бывает только в начале, значит это номер целиком
					const isWhole = !isTyped && picked.startsWith('+');

					return { elementState: { value, selection: isWhole ? [0, value.length] : [from, to] }, data: picked };
				}

				// автозаполнение ставит весь текст сразу, мимо вставки. Текст, который маска не меняет, вернула отмена
				if (actionType === 'validation' && hasExtraDigits(value) && format(value) !== value) {
					const number = extractPhone(value);

					return { elementState: { value: number, selection: [number.length, number.length] }, data };
				}

				let start = from;
				let end = to;

				// пробел и скобку маска поставила бы обратно, поэтому стираем цифру за ними
				while (actionType === 'deleteBackward' && start > 0 && isSeparator(value.slice(start, end))) {
					start--;
				}

				while (actionType === 'deleteForward' && end < value.length && isSeparator(value.slice(start, end))) {
					end++;
				}

				return { elementState: { value, selection: [start, end] }, data };
			}
		],
		postprocessors: [
			({ value, selection: [from, to] }) => {
				const text = format(value);

				if (text === value) {
					return { value, selection: [from, to] };
				}

				const total = cleanPhone(value).length;

				const move = (caret: number) => {
					const count = cleanPhone(value.slice(0, caret)).length;

					return count === total ? text.length : findCaret(text, count);
				};

				return { value: text, selection: [move(from), move(to)] };
			}
		]
	};

	return {
		mask,
		setFormat: (next) => {
			format = next;
		}
	};
}
