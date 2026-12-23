import { findLink } from './find-link';
import { keepRange } from './keep-range';
import { unwrap } from './unwrap';

/** Убирает ссылку под курсором, её текст остаётся. */
export const removeLink = (root: HTMLElement, range: Range): void => {
	const link = findLink(root, range);

	if (!link) {
		return;
	}

	const restore = keepRange(root, range);
	unwrap(link);
	restore();
	root.normalize();
};
