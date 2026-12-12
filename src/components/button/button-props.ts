import type { ComponentProps } from 'react';

import type { ButtonVariant } from './button-variant';

/** Принимает всё, что обычный `<button>`, включая `ref`. */
export interface ButtonProps extends ComponentProps<'button'> {
	/** @default 'base' */
	variant?: ButtonVariant;
}
