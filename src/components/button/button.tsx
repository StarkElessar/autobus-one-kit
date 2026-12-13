import styles from './button.module.scss';

import cn from 'classnames';
import { Children, type ComponentPropsWithRef, type ElementType, type ReactNode } from 'react';

import { Icon } from '#components/icon';
import type { IconDefinition } from '#icons';

export const ButtonVariant = {
	/** Обычная кнопка. */
	Base: 'base',
	/** Главное действие на экране. */
	Primary: 'primary'
} as const;

export type ButtonVariant = typeof ButtonVariant[keyof typeof ButtonVariant];

/** То, что добавляет сам кит, какой бы тег ни стоял в `as`. */
interface ButtonOwnProps {
	/** @default 'base' */
	variant?: ButtonVariant;
	/** Иконка перед текстом. Кнопка без текста становится квадратной, ей нужен `aria-label`. */
	icon?: IconDefinition;
	children?: ReactNode;
	/** Только строка, даже если компонент из `as` принимает функцию. */
	className?: string | undefined;
}

/**
 * Принимает всё, что принимает тег или компонент из `as`, включая `ref`. По умолчанию это `<button>`.
 * Готовый HTML не принимает: содержимое собирает сам компонент.
 */
export type ButtonProps<T extends ElementType = 'button'> =
	& ButtonOwnProps
	& {
		/** Тег или компонент вместо `<button>`: `'a'` для ссылки, `Link` для роутера. */
		as?: T;
	}
	& Omit<ComponentPropsWithRef<T>, keyof ButtonOwnProps | 'as' | 'dangerouslySetInnerHTML'>;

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
