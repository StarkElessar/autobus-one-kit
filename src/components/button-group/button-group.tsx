import styles from './button-group.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, createContext, type KeyboardEvent, type ReactNode, useContext } from 'react';

import { Button, type ButtonProps } from '#components/button';
import { useFieldControl } from '#internal/field-context';
import { useControllableValue } from '#internal/use-controllable-value';

type ButtonValue = string | number;

interface ButtonGroupContextValue {
	selected: readonly ButtonValue[];
	onSelect: (value: ButtonValue, button: HTMLButtonElement) => void;
	disabled: boolean;
}

const ButtonGroupContext = createContext<ButtonGroupContextValue | null>(null);

interface ButtonGroupOwnProps extends Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'role' | 'dangerouslySetInnerHTML'> {
	/** Недоступна вся группа. */
	disabled?: boolean | undefined;
	/** Подсвечивает ошибку. Внутри `Field` её подсвечивает и `error` поля. */
	invalid?: boolean | undefined;
	children?: ReactNode;
}

interface SingleProps<T extends ButtonValue> {
	multiple?: false | undefined;
	/** Выбранное значение, `null` значит «ничего». Вместе с `onValueChange` выбором управляет страница. */
	value?: T | null | undefined;
	/** Начальный выбор, если им управляет сам компонент. */
	defaultValue?: T | null | undefined;
	/** Срабатывает, когда пользователь выбрал другую кнопку. */
	// NoInfer: без strictFunctionTypes TypeScript взял бы тип ещё и из setState
	onValueChange?: ((value: NoInfer<T>) => void) | undefined;
}

interface MultipleProps<T extends ButtonValue> {
	/** Можно выбрать несколько кнопок. */
	multiple: true;
	value?: readonly T[] | undefined;
	defaultValue?: readonly T[] | undefined;
	/** Значения идут в порядке кнопок, а не кликов. */
	onValueChange?: ((value: NoInfer<T>[]) => void) | undefined;
}

export type ButtonGroupRootProps<T extends ButtonValue> = ButtonGroupOwnProps & (SingleProps<T> | MultipleProps<T>);

/** Одно значение, список или ничего: внутри режимы отличаются только этим. */
type Selection = ButtonValue | null | readonly ButtonValue[];

const groupSelector = '[role="group"]';

/** Кнопки группы в том порядке, в каком их видит пользователь. */
const getButtons = (group: Element | null) => [...group?.querySelectorAll<HTMLButtonElement>('button[aria-pressed]') ?? []];

function ButtonGroupRoot<T extends ButtonValue>(props: ButtonGroupOwnProps & SingleProps<T>): ReactNode;
// eslint-disable-next-line @typescript-eslint/unified-signatures -- из объединения TypeScript не выводит тип списка
function ButtonGroupRoot<T extends ButtonValue>(props: ButtonGroupOwnProps & MultipleProps<T>): ReactNode;
function ButtonGroupRoot({
	multiple = false,
	value: ownValue,
	defaultValue,
	onValueChange,
	disabled = false,
	invalid: ownInvalid,
	className,
	onKeyDown,
	children,
	...rest
}: ButtonGroupRootProps<ButtonValue>) {
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const [selection, setSelection] = useControllableValue<Selection>({
		value: ownValue,
		defaultValue: defaultValue ?? null,
		// что уходит наружу, решает multiple: тип пропсов держит их вместе
		onValueChange: onValueChange as ((value: Selection) => void) | undefined
	});
	const selected = selection === null ? [] : typeof selection === 'object' ? selection : [selection];

	const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;

		// с Alt и Ctrl стрелки листают историю и рабочие столы
		if (step === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}

		const buttons = getButtons(event.currentTarget).filter((button) => !button.matches(':disabled'));
		const index = buttons.indexOf(event.target as HTMLButtonElement);

		// фокус на чём-то другом, что страница положила внутрь группы
		if (index === -1) {
			return;
		}

		event.preventDefault();
		buttons[(index + step + buttons.length) % buttons.length]?.focus();
	};

	return (
		<div
			{...rest}
			role='group'
			aria-labelledby={labelledBy}
			className={cn(styles.root, className)}
			data-invalid={invalid || undefined}
			onKeyDown={(event) => {
				moveFocus(event);
				onKeyDown?.(event);
			}}
		>
			<ButtonGroupContext
				value={{
					selected,
					onSelect: (value, button) => {
						if (!multiple) {
							setSelection(value);
							return;
						}

						const next = selected.includes(value) ? selected.filter((other) => other !== value) : [...selected, value];
						const order = getButtons(button.closest(groupSelector)).map((other) => other.value);

						setSelection(next.sort((a, b) => order.indexOf(String(a)) - order.indexOf(String(b))));
					},
					disabled
				}}
			>
				{children}
			</ButtonGroupContext>
		</div>
	);
}

/** Всё, что принимает `Button`, кроме того, что решает группа. */
export interface ButtonGroupItemProps extends Omit<ButtonProps, 'as' | 'variant' | 'type' | 'value' | 'aria-pressed'> {
	value: ButtonValue;
}

function ButtonGroupItem({
	value,
	disabled = false,
	className,
	onClick,
	...rest
}: ButtonGroupItemProps) {
	const group = useContext(ButtonGroupContext);

	if (!group) {
		throw new Error('ButtonGroup.Item работает только внутри ButtonGroup.Root');
	}

	return (
		<Button
			{...rest}
			value={value}
			disabled={disabled || group.disabled}
			aria-pressed={group.selected.includes(value)}
			className={cn(styles.item, className)}
			onClick={(event) => {
				onClick?.(event);

				if (!event.defaultPrevented) {
					group.onSelect(value, event.currentTarget);
				}
			}}
		/>
	);
}

/** Слитые кнопки, из которых выбирают одну или несколько. `Root` хранит выбор, `Item` это кнопка. */
export const ButtonGroup = {
	Root: ButtonGroupRoot,
	Item: ButtonGroupItem
};
