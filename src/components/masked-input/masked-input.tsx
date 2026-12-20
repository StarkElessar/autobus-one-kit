import { useMemo, useState } from 'react';

import type { InputProps } from '#components/input';
import { InputBase } from '#internal';
import { fitsMask, looseMask, patternMask } from '#internal/masks';
import { useTextValue } from '#internal/use-controllable-value';
import type { Mask } from '#internal/use-mask';

/** Пропсы как у `Input`, кроме `type` и `allow`. */
export interface MaskedInputProps extends Omit<InputProps, 'type' | 'allow'> {
	/**
	 * Каким должен быть каждый символ: `0` цифра, `L` латинская буква, `A` латинская буква или цифра, `&` любой символ, кроме пробела,
	 * `#` цифра, плюс или минус. Остальные знаки стоят как есть, например `00-000/A`. `\0` это ноль как есть.
	 * Без маски поле обычное: так бывает, пока она не пришла с сервера.
	 */
	mask?: string | undefined;
}

export function MaskedInput({
	value,
	defaultValue,
	onValueChange,
	mask,
	onCompositionStart,
	onCompositionEnd,
	...rest
}: MaskedInputProps) {
	const [text, setText] = useTextValue({ value, defaultValue, onValueChange });

	// новая маска подключает Maskito заново, и отмена забывает прошлое
	const masks = useMemo(
		() => {
			if (mask === undefined) {
				return null;
			}

			const strict = patternMask(mask);

			return { strict, loose: looseMask(strict) };
		},
		[mask]
	);
	// слово с экранной клавиатуры отбирается в конце, до этого маску менять нельзя: она должна видеть его с начала
	const [wordMask, setWordMask] = useState<Mask | null>(null);
	// значение от страницы и смена маски ничего не отбрасывают: пока текст не подходит, отбирается только новый ввод
	const activeMask = wordMask ?? (masks && (fitsMask(masks.strict, text) ? masks.strict : masks.loose));

	return (
		<InputBase
			{...rest}
			type='text'
			mask={activeMask}
			holdComposition
			text={text}
			onTextChange={setText}
			onCompositionStart={(event) => {
				setWordMask(activeMask);
				onCompositionStart?.(event);
			}}
			onCompositionEnd={(event) => {
				setWordMask(null);
				onCompositionEnd?.(event);
			}}
		/>
	);
}
