import type { ComponentPropsWithRef } from 'react';

import { InputBase } from '#internal/input-base';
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
}

export function Input({
	value,
	defaultValue,
	onValueChange,
	type = 'text',
	...rest
}: InputProps) {
	const [text, setText] = useTextValue({ value, defaultValue, onValueChange });

	return <InputBase {...rest} type={type} text={text} onTextChange={setText}/>;
}
