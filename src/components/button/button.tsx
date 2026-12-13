import styles from './button.module.scss';

import cn from 'classnames';
import { Children, type ElementType, type ReactNode } from 'react';

import { Icon } from '#components/icon';

import type { ButtonProps } from './button-props';
import { ButtonVariant } from './button-variant';

// Снаружи пропсы зависят от as. Внутри хватает пропсов обычной кнопки: остальное уходит на тег как есть
export function Button<T extends ElementType = 'button'>(props: ButtonProps<T>): ReactNode;
export function Button({
	as: Tag = 'button',
	variant = ButtonVariant.Base,
	type,
	icon,
	className,
	children,
	...rest
}: Omit<ButtonProps, 'as'> & { as?: ElementType }) {
	// toArray отбрасывает false и null, поэтому {isWide && 'Сохранить'} тоже считается пустой подписью
	const isIconOnly = icon !== undefined && Children.toArray(children).every((child) => child === '');

	return (
		<Tag
			{...rest}
			type={type ?? (Tag === 'button' ? 'button' : undefined)}
			className={cn(styles.button, className)}
			data-variant={variant}
			data-icon-only={isIconOnly || undefined}
		>
			{icon && <Icon icon={icon}/>}
			{children}
		</Tag>
	);
}
