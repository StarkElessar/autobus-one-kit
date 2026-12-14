import { type ComponentPropsWithRef, useMemo } from 'react';

import { InputBase } from '#internal/input-base';
import { allowMask } from '#internal/masks';
import { useTextValue } from '#internal/use-controllable-value';

/** Принимает всё, что принимает `<input>`, включая `ref`. `className` уходит на рамку поля, остальное на `<input>`. */
export interface InputProps extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'defaultValue' | 'type'> {
	/** `null` показывается как пустое поле. */
	value?: string | null | undefined;
	defaultValue?: string | null | undefined;
	/** Срабатывает на каждое изменение текста. Пустое поле отдаёт `''`. */
	onValueChange?: ((value: string) => void) | undefined;
	/**
	 * Типов `email` и `url` нет: с ними браузер сам проверяет значение и не отправляет форму, например из-за `site.ru`.
	 * Нужную клавиатуру на телефоне включает `inputMode`. Для пароля есть `PasswordInput`.
	 * @default 'text'
	 */
	type?: 'text' | 'search' | 'tel' | undefined;
	invalid?: boolean | undefined;
	/**
	 * Каким должен быть каждый символ, например `/\d/`. Остальные не вводятся, а из вставки выбрасываются.
	 * Текст, который уже стоит в поле, не чистится.
	 */
	allow?: RegExp | undefined;
}

export function Input({
	value,
	defaultValue,
	onValueChange,
	type = 'text',
	allow,
	maxLength,
	...rest
}: InputProps) {
	const [text, setText] = useTextValue({ value, defaultValue, onValueChange });

	const { source, flags } = allow ?? {};

	// useMemo здесь не ради скорости: новая маска подключает Maskito заново, и пропадают отмена и недописанное слово.
	// allow={/\d/} в разметке это новый объект на каждом рендере, поэтому сравниваем содержимое
	const mask = useMemo(
		() => source === undefined ? null : allowMask(new RegExp(source, flags), maxLength),
		[source, flags, maxLength]
	);

	return (
		<InputBase
			{...rest}
			type={type}
			// с allow длину считает маска: браузер обрезал бы слово раньше, чем из него уйдёт лишнее
			maxLength={mask ? undefined : maxLength}
			mask={mask}
			text={text}
			onTextChange={setText}
		/>
	);
}
