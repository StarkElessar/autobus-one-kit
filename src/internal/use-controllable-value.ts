import { useState } from 'react';

interface ControllableValueOptions<T> {
	/** `undefined`: страница значением не управляет, его хранит сам компонент. */
	value: T | undefined;
	defaultValue: T;
	onValueChange: ((value: T) => void) | undefined;
}

/** Значение, которым управляет страница или сам компонент. То же самое значение второй раз наружу не уходит. */
export function useControllableValue<T>({
	value,
	defaultValue,
	onValueChange
}: ControllableValueOptions<T>): [value: T, setValue: (next: T) => void] {
	const [ownValue, setOwnValue] = useState(defaultValue);
	const current = value === undefined ? ownValue : value;

	const setValue = (next: T) => {
		if (Object.is(next, current)) {
			return;
		}

		setOwnValue(next);
		onValueChange?.(next);
	};

	return [current, setValue];
}
