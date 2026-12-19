import { maskitoNumber } from '@maskito/kit';

import type { Mask } from '../use-mask';

import { maxDigits, type NumberFormat, parsePastedNumber } from './number';

/** Текст поля без `suffix`: в нём бывают свои цифры и точки. */
export function withoutSuffix(text: string, suffix: string): string {
	const start = text.lastIndexOf(suffix);

	return suffix === '' || start === -1 ? text : text.slice(0, start) + text.slice(start + suffix.length);
}

interface NumberMaskOptions {
	/** Сколько знаков после запятой можно набрать. */
	maxFraction: number;
	allowNegative: boolean;
	grouping: boolean;
	format: NumberFormat;
	/** Текст после числа. */
	suffix: string;
}

/** Маска числа. Границ не знает: их ставит фиксация, иначе при `min={10}` не начать набирать 15. */
export function numberMask({ maxFraction, allowNegative, grouping, format, suffix }: NumberMaskOptions): Mask {
	const { preprocessors, postprocessors, ...mask } = maskitoNumber({
		// у вставленного числа знаков бывает больше, поэтому предел держит сама маска
		maximumFractionDigits: Infinity,
		decimalSeparator: format.decimal,
		decimalPseudoSeparators: ['.', ','],
		thousandSeparator: grouping ? format.group : '',
		minusSign: '-',
		// ноль здесь не граница, а запрет минуса
		min: allowNegative ? -Infinity : 0
	});
	/** Сколько цифр было до правки. В числе от страницы их бывает больше предела. */
	let digitsBefore = 0;
	/** Сколько знаков после запятой помещается сейчас: у вставленного числа лишние видны до фиксации. */
	let fractionLimit = maxFraction;
	let isPasted = false;
	/** Весь текст заменило автозаполнение. */
	let isReplaced = false;
	/** Текст стирают: лишних цифр от этого не бывает. */
	let isErased = false;
	/** Правят выделенный текст, а не у курсора. */
	let hasSelection = false;

	/** Сколько в тексте значащих цифр: нули в начале и в конце дроби не считаются. */
	const countDigits = (text: string) => {
		const significant = text.includes(format.decimal) ? text.replace(/0+$/, '') : text;

		return significant.replace(/\D/g, '').replace(/^0+/, '').length;
	};

	const countShownFraction = (text: string) => text.split(format.decimal)[1]?.length ?? 0;

	/** Что из набранного войдёт между `head` и `tail`, чтобы цифр не стало слишком много. */
	const pick = (data: string, head: string, tail: string) => {
		let picked = '';

		for (const char of data) {
			if (!/\d/.test(char) || countDigits(head + picked + char + tail) <= maxDigits) {
				picked += char;
			}
		}

		return picked;
	};

	/** Чужой текст как число целиком: столько знаков после запятой, сколько в нём есть. Пустая строка, если взять нечего. */
	const readPasted = (text: string) => {
		const [whole = '', fraction = ''] = parsePastedNumber(text)?.split('.') ?? [];
		const isForbidden = whole === '' || countDigits(whole) > maxDigits || (whole.startsWith('-') && !allowNegative);
		const pasted = isForbidden ? '' : pick(`${whole}${fraction && format.decimal}${fraction}`, '', '');

		fractionLimit = Math.max(maxFraction, countShownFraction(pasted));

		return pasted;
	};

	return {
		...mask,
		plugins: [
			// свои плагины Maskito правят текст при уходе с поля, здесь это делает фиксация
			(element) => {
				const remember = () => {
					const text = withoutSuffix(element.value, suffix);

					digitsBefore = countDigits(text);
					fractionLimit = Math.max(maxFraction, countShownFraction(text));
				};

				const beforeInput = (event: InputEvent) => {
					isPasted = event.inputType !== 'insertText';
					hasSelection = element.selectionStart !== element.selectionEnd;

					// слово в наборе меняется по частям, сравнивать его надо с текстом до начала набора
					if (!event.isComposing) {
						remember();
					}
				};

				const input = (event: Event) => {
					// автозаполнение приходит обычным событием без beforeinput, в Firefox заменой текста
					isReplaced = !(event instanceof InputEvent) || event.inputType === 'insertReplacementText';
					isErased = event instanceof InputEvent && event.inputType.startsWith('delete');

					// отмена возвращает прежний текст, лишних цифр в нём нет
					if (event instanceof InputEvent && event.inputType.startsWith('history')) {
						remember();
					}
				};

				// маску могли сменить посреди набора
				remember();
				element.addEventListener('beforeinput', beforeInput);
				element.addEventListener('compositionstart', remember);
				element.addEventListener('input', input, { capture: true });

				return () => {
					element.removeEventListener('beforeinput', beforeInput);
					element.removeEventListener('compositionstart', remember);
					element.removeEventListener('input', input, { capture: true });
				};
			}
		],
		preprocessors: [
			// остальные обработчики видят только число
			({ elementState: { value, selection: [from, to] }, data }, actionType) => {
				const number = withoutSuffix(value, suffix);

				if (number === value) {
					return { elementState: { value, selection: [from, to] }, data };
				}

				const numberEnd = value.lastIndexOf(suffix);
				const move = (caret: number) => caret <= numberEnd ? caret : Math.max(numberEnd, caret - suffix.length);
				// Backspace после suffix стирает последнюю цифру
				const isBehind = actionType === 'deleteBackward' && !hasSelection && from >= numberEnd;

				return { elementState: { value: number, selection: [isBehind ? numberEnd - 1 : move(from), move(to)] }, data };
			},
			({ elementState, data }, actionType) => {
				const { value, selection: [from, to] } = elementState;

				if (actionType === 'insert') {
					if (isPasted && from === 0 && to === value.length) {
						// пустую вставку Maskito отменяет, текст и выделение остаются
						return { elementState, data: readPasted(data) };
					}

					// точка и запятая равны, даже если одна из них разделяет тысячи
					const typed = isPasted ? data.replace(/\D/g, '') : data.replace(/^[.,]$/, () => format.decimal);
					const picked = pick(typed, value.slice(0, from), value.slice(to));

					// перед минусом набирать нельзя: Maskito стёр бы его
					return to === 0 && value.startsWith('-')
						? { elementState: { value, selection: [1, 1] }, data: picked }
						: { elementState, data: picked };
				}

				if (actionType === 'validation' && isReplaced) {
					const replaced = readPasted(value);

					return { elementState: { value: replaced, selection: [replaced.length, replaced.length] }, data };
				}

				// слово с экранной клавиатуры вставил браузер, лишние цифры в нём последние перед курсором
				if (actionType === 'validation' && !isErased) {
					let head = value.slice(0, to);
					const tail = value.slice(to);

					while (countDigits(head + tail) > Math.max(maxDigits, digitsBefore) && /\d/.test(head)) {
						head = head.replace(/\d\D*$/, '');
					}

					return { elementState: { value: head + tail, selection: [Math.min(from, head.length), head.length] }, data };
				}

				return { elementState, data };
			},
			...preprocessors
		],
		postprocessors: [
			...postprocessors,
			({ value, selection: [from, to] }) => {
				const decimalIndex = value.indexOf(format.decimal);
				// целому числу не нужен и сам разделитель
				const end = fractionLimit > 0 ? decimalIndex + format.decimal.length + fractionLimit : decimalIndex;
				const fitted = decimalIndex === -1 ? value : value.slice(0, end);

				return {
					value: fitted && fitted + suffix,
					selection: [Math.min(from, fitted.length), Math.min(to, fitted.length)]
				};
			}
		]
	};
}
