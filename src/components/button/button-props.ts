import type { ComponentPropsWithRef, ElementType } from 'react';

import type { ButtonOwnProps } from './button-own-props';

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
