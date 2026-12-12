import styles from './button.module.scss';

import cn from 'classnames';

import type { ButtonProps } from './button-props';
import { ButtonVariant } from './button-variant';

export function Button({
	variant = ButtonVariant.Base,
	type = 'button',
	className,
	...rest
}: ButtonProps) {
	return (
		<button
			{...rest}
			type={type}
			className={cn(styles.button, className)}
			data-variant={variant}
		/>
	);
}
