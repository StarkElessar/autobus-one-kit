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

/** Пропускает только символы, которые подходят под `allow`, и следит за длиной. Текст, который уже стоит в поле, не трогает. */
export function allowMask(allow: RegExp, maxLength = Infinity): Mask {
	// с флагами g и y регулярное выражение помнит место прошлого совпадения
	const allowed = new RegExp(allow.source, allow.flags.replace(/[gy]/g, ''));
	/** Текст до изменения, которое сейчас обрабатывается. */
	let previous = '';

	const pick = (text: string, room: number): string => {
		let picked = '';

		for (const char of text) {
			if (allowed.test(char) && picked.length + char.length <= room) {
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
					case 'insert':
						return { elementState, data: pick(data, maxLength - value.length + selection[1] - selection[0]) };

					// экранная клавиатура и автозаполнение меняют текст сами, о добавленном узнаём уже после
					case 'validation': {
						const { head, inserted, tail } = splitInserted(previous, value, selection[1]);
						const room = maxLength - head.length - tail.length;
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

const digit = /\d/;
const letter = /[a-z]/i;
const letterOrDigit = /[a-z\d]/i;
const notSpace = /\S/;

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

	return { mask: Array.from(signs, ([sign, escaped]) => escaped ?? slots[sign] ?? sign) };
}

/** Подходит ли текст маске: на каждом месте подходящий символ, длина не больше маски. Недописанный текст подходит. */
export function fitsMask({ mask }: PatternMask, text: string): boolean {
	// по кодовым единицам, как считает Maskito
	return text.length <= mask.length && text.split('').every((char, index) => {
		const sign = mask[index];

		return sign instanceof RegExp ? sign.test(char) : sign === char;
	});
}
