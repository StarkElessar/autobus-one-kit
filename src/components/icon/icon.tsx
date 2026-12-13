import styles from './icon.module.scss';

import cn from 'classnames';

import type { IconProps } from './icon-props';

/** Иконка в цвет текста. По умолчанию это украшение, поэтому скрыта от скринридера. */
export function Icon({
	icon,
	className,
	...rest
}: IconProps) {
	return (
		<svg
			aria-hidden='true'
			{...rest}
			className={cn(styles.icon, className)}
			viewBox={icon.viewBox}
		>
			<path d={icon.path}/>
		</svg>
	);
}
