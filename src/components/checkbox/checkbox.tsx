import type { ReactNode } from 'react';

import { CheckBase, type CheckBaseProps } from '#internal/check-base';
import { useControllableValue } from '#internal/use-controllable-value';

export interface CheckboxProps extends Omit<CheckBaseProps, 'type'> {
	/** Отмечен ли. Вместе с `onCheckedChange` значением управляет страница. */
	checked?: boolean | undefined;
	/** Начальное состояние, если им управляет сам компонент. */
	defaultChecked?: boolean | undefined;
	/** Срабатывает, когда флажок переключил пользователь. */
	onCheckedChange?: ((checked: boolean) => void) | undefined;
	/** Подсвечивает ошибку. Внутри `Field` её подсвечивает и `error` поля. */
	invalid?: boolean | undefined;
	/** Подпись. Без неё остаётся один квадрат. */
	children?: ReactNode;
}

/** Флажок с подписью. `className` уходит на обёртку, остальное на `<input type='checkbox'>`. */
export function Checkbox({
	checked: ownChecked,
	defaultChecked = false,
	onCheckedChange,
	onChange,
	...rest
}: CheckboxProps) {
	const [checked, setChecked] = useControllableValue({
		value: ownChecked,
		defaultValue: defaultChecked,
		onValueChange: onCheckedChange
	});

	return (
		<CheckBase
			{...rest}
			type='checkbox'
			checked={checked}
			onChange={(event) => {
				setChecked(event.currentTarget.checked);
				onChange?.(event);
			}}
		/>
	);
}
