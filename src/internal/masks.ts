import type { Mask } from './use-mask';

/**
 * Делит новый текст на прежнее начало, добавленное и прежний конец. Считает символами, чтобы не разрезать эмодзи.
 * Добавленное заканчивается у курсора: иначе не понять, какая из одинаковых букв новая.
 */
const splitInserted = (previous: string, next: string, caret: number) => {
	const before = Array.from(previous);
	const after = Array.from(next);
	const shortest = Math.min(before.length, after.length);
	const maxTail = Math.min(before.length, Array.from(next.slice(caret)).length);
	let head = 0;
	let tail = 0;

	while (tail < maxTail && before[before.length - tail - 1] === after[after.length - tail - 1]) {
		tail++;
	}

	while (head < shortest - tail && before[head] === after[head]) {
		head++;
	}

	const tailStart = after.length - tail;

	return {
		head: after.slice(0, head).join(''),
		inserted: after.slice(head, tailStart).join(''),
		tail: after.slice(tailStart).join('')
	};
};

/**
 * Отбирает только то, что вводят. Текст, который уже стоит в поле, не трогает.
 * `roomFor` говорит, сколько войдёт, если `kept` символов остаётся, а `replaced` заменяется.
 */
function filterMask(isAllowed: (char: string) => boolean, roomFor: (kept: number, replaced: number) => number): Mask {
	/** Текст до изменения, которое сейчас обрабатывается. */
	let previous = '';

	const pick = (text: string, room: number): string => {
		let picked = '';

		for (const char of text) {
			if (isAllowed(char) && picked.length + char.length <= room) {
				picked += char;
			}
		}

		return picked;
	};

	return {
		mask: /^[^]*$/,
		plugins: [
			(element) => {
				const beforeInput = (event: InputEvent) => {
					// слово в наборе меняется по частям, сравнивать его надо с текстом до начала набора
					if (!event.isComposing) {
						previous = element.value;
					}
				};

				const compositionStart = () => {
					previous = element.value;
				};

				const input = (event: Event) => {
					if (!(event instanceof InputEvent)) {
						// автозаполнение заменяет весь текст, поэтому новый он весь
						previous = '';
					}
					else if (event.inputType.startsWith('history')) {
						// отмена возвращает прежний текст, он не введён заново
						previous = element.value;
					}
				};

				element.addEventListener('beforeinput', beforeInput);
				element.addEventListener('compositionstart', compositionStart);
				element.addEventListener('input', input, { capture: true });

				return () => {
					element.removeEventListener('beforeinput', beforeInput);
					element.removeEventListener('compositionstart', compositionStart);
					element.removeEventListener('input', input, { capture: true });
				};
			}
		],
		preprocessors: [
			({ elementState, data }, actionType) => {
				const { value, selection } = elementState;

				switch (actionType) {
					case 'insert': {
						const replaced = selection[1] - selection[0];

						return { elementState, data: pick(data, roomFor(value.length - replaced, replaced)) };
					}

					// экранная клавиатура и автозаполнение меняют текст сами, о добавленном узнаём уже после
					case 'validation': {
						const { head, inserted, tail } = splitInserted(previous, value, selection[1]);
						const kept = head.length + tail.length;
						const room = roomFor(kept, previous.length - kept);
						const move = (caret: number) => {
							const offset = caret - head.length;

							return offset <= 0
								? caret
								: head.length + pick(inserted.slice(0, offset), room).length + Math.max(offset - inserted.length, 0);
						};

						return {
							elementState: {
								value: head + pick(inserted, room) + tail,
								selection: [move(selection[0]), move(selection[1])]
							}
						};
					}

					// удаление
					default:
						return { elementState, data };
				}
			}
		]
	};
}

/** Пропускает только символы, которые подходят под `allow`, и следит за длиной. */
export function allowMask(allow: RegExp, maxLength = Infinity): Mask {
	// с флагами g и y регулярное выражение помнит место прошлого совпадения
	const allowed = new RegExp(allow.source, allow.flags.replace(/[gy]/g, ''));

	return filterMask((char) => allowed.test(char), (kept) => maxLength - kept);
}

const digit = /\d/;
const letter = /[a-z]/i;
const letterOrDigit = /[a-z\d]/i;
/** Без эмодзи: оно занимает два места, а в маске место на один символ. */
const notSpace = /^\S$/;

/** Знаки маски и что на их месте можно ввести. `9`, `?`, `a`, `C` из Kendo, там они пропускали ещё и пробел. */
const slots: Record<string, RegExp> = {
	0: digit,
	9: digit,
	L: letter,
	'?': letter,
	A: letterOrDigit,
	a: letterOrDigit,
	'&': notSpace,
	C: notSpace,
	'#': /[\d+-]/
};

/** Маска, у которой на каждом месте свой знак: проверка или постоянная строка. */
export type PatternMask = Mask & { mask: Array<RegExp | string> };

/** Маска из строки вроде `00-000/A`: на каждом месте свой знак, остальные знаки стоят как есть. */
export function patternMask(pattern: string): PatternMask {
	// после обратной косой черты знак обычный, сама черта в конце маски тоже
	const signs = pattern.matchAll(/\\(.)|./gsu);
	const mask: Array<RegExp | string> = Array.from(signs, ([sign, escaped]) => escaped ?? slots[sign] ?? sign);
	/** Текст до слова, которое набирают с экранной клавиатуры. */
	let beforeWord: string | null = null;

	/** Встаёт ли весь текст по местам, начиная с `start`. Постоянные знаки пропускает, их добавит Maskito. */
	const fitsFrom = (text: string, start: number) => {
		const free = mask.slice(start).filter((sign) => sign instanceof RegExp);

		return Array.from(text).every((char, index) => free[index]?.test(char));
	};

	/** Текст от `start` до `end` без постоянных знаков. */
	const withoutFixed = (text: string, start: number, end = text.length) =>
		text.split('').filter((_, index) => index >= start && index < end && mask[index] instanceof RegExp).join('');

	/** Обратно: расставляет постоянные знаки перед символами. */
	const withFixed = (chars: string) => {
		let text = '';

		for (const char of chars) {
			for (let sign = mask[text.length]; typeof sign === 'string'; sign = mask[text.length]) {
				text += sign;
			}

			text += char;
		}

		return text;
	};

	/** Что из введённого между `from` и `to` войдёт, не вытолкнув текст после них. Сам Maskito его бы вытолкнул. */
	const pick = (data: string, previous: string, from: number, to: number) => {
		const rest = withoutFixed(previous, to);
		let suitable = '';
		let picked = '';

		for (const char of data) {
			if (fitsFrom(suitable + char, from)) {
				suitable += char;

				if (fitsFrom(suitable + rest, from)) {
					picked = suitable;
				}
			}
		}

		// выделенное заменяется всегда: остаток мог не встать на место уже потому, что его удалили
		return picked || (from < to ? suitable : '');
	};

	return {
		mask,
		plugins: [
			(element) => {
				const compositionStart = () => {
					beforeWord = element.value;
				};

				element.addEventListener('compositionstart', compositionStart);

				return () => {
					element.removeEventListener('compositionstart', compositionStart);
				};
			}
		],
		preprocessors: [
			({ elementState, data }, actionType) => {
				const { value, selection: [from, to] } = elementState;

				if (actionType === 'insert' && to < value.length) {
					return { elementState, data: pick(data, value, from, to) };
				}

				// слово вставил браузер, о нём узнаём, когда оно закончено
				if (actionType === 'validation' && beforeWord !== null) {
					const { head, inserted, tail } = splitInserted(beforeWord, value, to);
					const tailStart = beforeWord.length - tail.length;
					const start = withoutFixed(beforeWord, 0, head.length) + pick(inserted, beforeWord, head.length, tailStart);
					const rest = withoutFixed(beforeWord, tailStart);

					beforeWord = null;

					if (tail) {
						const caret = withFixed(start).length;

						return { elementState: { value: withFixed(start + rest), selection: [caret, caret] }, data };
					}
				}

				return { elementState, data };
			}
		]
	};
}

/** Для текста, который маске не подходит: вводятся только символы, которые в ней бывают, и длиннее маски текст не становится. */
export function looseMask({ mask }: PatternMask): Mask {
	return filterMask(
		(char) => mask.some((sign) => sign instanceof RegExp ? sign.test(char) : sign === char),
		// заменить выделенное можно и в тексте длиннее маски
		(kept, replaced) => Math.max(mask.length - kept, replaced)
	);
}

/** Подходит ли текст маске: на каждом месте подходящий символ, длина не больше маски. Недописанный текст подходит. */
export function fitsMask({ mask }: PatternMask, text: string): boolean {
	return text.length <= mask.length && Array.from(text).every((char, index) => {
		const sign = mask[index];

		return sign instanceof RegExp ? sign.test(char) : sign === char;
	});
}
