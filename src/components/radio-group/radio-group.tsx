import styles from './radio-group.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, createContext, type ReactNode, useContext, useId } from 'react';

import { CheckBase, type CheckBaseProps } from '#internal';
import { useFieldControl } from '#internal/field-context';
import { useControllableValue } from '#internal/use-controllable-value';

type RadioValue = string | number;

interface RadioGroupContextValue {
	/** Одно на всю группу: по нему браузер знает, какие варианты ходят по стрелкам вместе. */
	name: string;
	value: RadioValue | null;
	onSelect: (value: RadioValue) => void;
	disabled: boolean;
	invalid: boolean;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

export interface RadioGroupRootProps<T extends RadioValue>
	extends Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'role' | 'dangerouslySetInnerHTML'> {
	/** Выбранное значение, `null` значит «ничего». Вместе с `onValueChange` выбором управляет страница. */
	value?: T | null | undefined;
	/** Начальный выбор, если им управляет сам компонент. */
	defaultValue?: T | null | undefined;
	/** Срабатывает, когда пользователь выбрал другой вариант. */
	// NoInfer: без strictFunctionTypes TypeScript взял бы тип ещё и из setState
	onValueChange?: ((value: NoInfer<T>) => void) | undefined;
	/** Недоступна вся группа. */
	disabled?: boolean | undefined;
	/** Подсвечивает ошибку. Внутри `Field` её подсвечивает и `error` поля. */
	invalid?: boolean | undefined;
	children?: ReactNode;
}

function RadioGroupRoot<T extends RadioValue>({
	value: ownValue,
	defaultValue = null,
	onValueChange,
	disabled = false,
	invalid: ownInvalid,
	className,
	children,
	...rest
}: RadioGroupRootProps<T>) {
	const name = useId();
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const [value, setValue] = useControllableValue<T | null>({
		value: ownValue,
		defaultValue,
		// null ставит только страница, выбрать его нельзя
		onValueChange: onValueChange as ((value: T | null) => void) | undefined
	});

	return (
		<div {...rest} role='radiogroup' aria-labelledby={labelledBy} className={cn(styles.root, className)}>
			{/* значения вариантов страница пишет того же типа, что и value, контекст об этом не знает */}
			<RadioGroupContext value={{ name, value, onSelect: setValue as (value: RadioValue) => void, disabled, invalid }}>
				{children}
			</RadioGroupContext>
		</div>
	);
}

export interface RadioGroupItemProps
	extends Omit<CheckBaseProps, 'type' | 'name' | 'value' | 'defaultValue' | 'checked' | 'defaultChecked' | 'invalid'> {
	value: RadioValue;
	/** Подпись варианта. */
	children?: ReactNode;
}

function RadioGroupItem({
	value,
	disabled = false,
	onChange,
	...rest
}: RadioGroupItemProps) {
	const group = useContext(RadioGroupContext);

	if (!group) {
		throw new Error('RadioGroup.Item работает только внутри RadioGroup.Root');
	}

	return (
		<CheckBase
			{...rest}
			type='radio'
			name={group.name}
			value={value}
			checked={value === group.value}
			disabled={disabled || group.disabled}
			invalid={group.invalid}
			onChange={(event) => {
				group.onSelect(value);
				onChange?.(event);
			}}
		/>
	);
}

/** Выбор одного варианта из нескольких. `Root` хранит выбор, `Item` это круг с подписью. */
export const RadioGroup = {
	Root: RadioGroupRoot,
	Item: RadioGroupItem
};
