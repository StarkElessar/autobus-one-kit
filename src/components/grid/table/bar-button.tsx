import styles from './bar-button.module.scss';

import cn from 'classnames';
import type { ComponentPropsWithRef } from 'react';

import { Icon } from '#components/icon';
import type { IconDefinition } from '#icons';

interface BarButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'type' | 'disabled'> {
	/** Нажать нельзя, но фокус остаётся: с клавиатуры до такого состояния доходят самой кнопкой. */
	isDisabled?: boolean;
	icon?: IconDefinition;
}

/** Кнопка без рамки в полосах вокруг таблицы. */
export function BarButton({
	isDisabled = false,
	icon,
	className,
	onClick,
	children,
	...rest
}: BarButtonProps) {
	return (
		<button
			{...rest}
			type='button'
			aria-disabled={isDisabled || undefined}
			className={cn(styles.button, className)}
			onClick={isDisabled ? undefined : onClick}
		>
			{icon && <Icon icon={icon}/>}
			{children}
		</button>
	);
}
