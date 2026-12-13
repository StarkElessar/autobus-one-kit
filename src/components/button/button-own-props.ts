import type { ReactNode } from 'react';

import type { IconDefinition } from '#icons';

import type { ButtonVariant } from './button-variant';

/** То, что добавляет сам кит, какой бы тег ни стоял в `as`. */
export interface ButtonOwnProps {
	/** @default 'base' */
	variant?: ButtonVariant;
	/** Иконка перед текстом. Кнопка без текста становится квадратной, ей нужен `aria-label`. */
	icon?: IconDefinition;
	children?: ReactNode;
	/** Только строка, даже если компонент из `as` принимает функцию. */
	className?: string | undefined;
}
