import type { ComponentProps } from 'react';

import type { IconDefinition } from '#icons';

/** Принимает всё, что обычный `<svg>`, кроме содержимого: его задаёт `icon`. */
export interface IconProps extends Omit<ComponentProps<'svg'>, 'children' | 'viewBox' | 'dangerouslySetInnerHTML'> {
	icon: IconDefinition;
}
