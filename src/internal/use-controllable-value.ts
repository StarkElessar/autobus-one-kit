import { useContext, useState } from 'react';

import { FieldContext } from './field-context';

interface ControllableValueOptions<T> {
	/** `undefined`: страница значением не управляет, его хранит сам компонент. */
	value: T | undefined;
	defaultValue: T;
	onValueChange: ((value: T) => void) | undefined;
	/** Для дат: два объекта с одним днём это одно значение. */
	isEqual?: ((first: T, second: T) => boolean) | undefined;
}

/** Состояние, которым управляет страница или сам компонент. То же самое второй раз наружу не уходит. */
export function useControllableState<T>({
	value,
	defaultValue,
	onValueChange,
	isEqual = Object.is
}: ControllableValueOptions<T>): [value: T, setValue: (next: T) => void] {
	const [ownValue, setOwnValue] = useState(defaultValue);
	const current = value === undefined ? ownValue : value;

	const setValue = (next: T) => {
		if (isEqual(next, current)) {
			return;
		}

		setOwnValue(next);
		onValueChange?.(next);
	};

	return [current, setValue];
}

/** То же для значения контрола. Отсюда `Field` узнаёт, что его исправили, самим контролам помнить об этом не нужно. */
export function useControllableValue<T>({ onValueChange, ...rest }: ControllableValueOptions<T>) {
	const field = useContext(FieldContext);

	return useControllableState({
		...rest,
		onValueChange: (next) => {
			onValueChange?.(next);
			field?.onEdit();
		}
	});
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
