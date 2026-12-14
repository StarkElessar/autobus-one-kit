import { useContext, useState } from 'react';

import { FieldContext } from './field-context';

interface ControllableValueOptions<T> {
	/** `undefined`: страница значением не управляет, его хранит сам компонент. */
	value: T | undefined;
	defaultValue: T;
	onValueChange: ((value: T) => void) | undefined;
}

/**
 * Значение, которым управляет страница или сам компонент. То же самое значение второй раз наружу не уходит.
 * Отсюда же `Field` узнаёт, что значение исправили, самим контролам помнить об этом не нужно.
 */
export function useControllableValue<T>({
	value,
	defaultValue,
	onValueChange
}: ControllableValueOptions<T>): [value: T, setValue: (next: T) => void] {
	const [ownValue, setOwnValue] = useState(defaultValue);
	const field = useContext(FieldContext);
	const current = value === undefined ? ownValue : value;

	const setValue = (next: T) => {
		if (Object.is(next, current)) {
			return;
		}

		setOwnValue(next);
		onValueChange?.(next);
		field?.onEdit();
	};

	return [current, setValue];
}

interface TextValueOptions {
	value: string | null | undefined;
	defaultValue: string | null | undefined;
	onValueChange: ((value: string) => void) | undefined;
}

/** То же для текста: `null` это пустое поле, наружу оно отдаёт `''`. */
export function useTextValue({
	value,
	defaultValue,
	onValueChange
}: TextValueOptions) {
	return useControllableValue({
		// undefined не заменяем: он значит, что текст хранит само поле
		value: value === null ? '' : value,
		defaultValue: defaultValue ?? '',
		onValueChange
	});
}
