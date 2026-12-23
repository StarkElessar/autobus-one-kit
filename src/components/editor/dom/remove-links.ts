import { getLinks } from './get-links';
import { keepRange } from './keep-range';
import { unwrap } from './unwrap';

/** Убирает ссылку под курсором и все ссылки в выделенном, их текст остаётся. */
export const removeLinks = (root: HTMLElement, range: Range): void => {
	const restore = keepRange(root, range);

	for (const link of getLinks(root, range)) {
		unwrap(link);
	}

	restore();
	root.normalize();
};
