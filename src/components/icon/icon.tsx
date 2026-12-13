import styles from './icon.module.scss';

import cn from 'classnames';
import type { ComponentProps } from 'react';

import type { IconDefinition } from '#icons';

/** Принимает всё, что обычный `<svg>`, кроме содержимого: его задаёт `icon`. */
export interface IconProps extends Omit<ComponentProps<'svg'>, 'children' | 'viewBox' | 'dangerouslySetInnerHTML'> {
	icon: IconDefinition;
}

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
