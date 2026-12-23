import type { SyntheticEvent } from 'react';

import { isControlTarget } from '../is-control-target';

/** Нажали на сам элемент, а не на ссылку или поле внутри него и не в окне, которое из него открыто. */
export function isOwnTarget({ target, currentTarget, defaultPrevented }: SyntheticEvent<HTMLElement>): boolean {
	return !defaultPrevented
		&& target instanceof Element
		&& currentTarget.contains(target)
		&& !currentTarget.contains(target.closest('summary, dialog, [popover]'))
		&& !isControlTarget(target, currentTarget);
}
