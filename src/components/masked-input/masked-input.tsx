import { useMemo } from 'react';

import type { InputProps } from '#components/input';
import { InputBase } from '#internal/input-base';
import { fitsMask, patternMask } from '#internal/masks';
import { useTextValue } from '#internal/use-controllable-value';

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
	...rest
}: MaskedInputProps) {
	const [text, setText] = useTextValue({ value, defaultValue, onValueChange });

	// новая маска подключает Maskito заново, и отмена забывает прошлое
	const maskOptions = useMemo(() => mask === undefined ? null : patternMask(mask), [mask]);
	// пока текст не подходит маске, поле обычное: значение от страницы и смена маски ничего не отбрасывают
	const activeMask = maskOptions && fitsMask(maskOptions, text) ? maskOptions : null;

	return (
		<InputBase
			{...rest}
			type='text'
			mask={activeMask}
			text={text}
			onTextChange={setText}
		/>
	);
}
