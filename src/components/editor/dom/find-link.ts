import { findAncestor } from './find-ancestor';
import { getSelectedTexts } from './get-selected-texts';

/** Ссылка под курсором или та, внутри которой стоит всё выделенное. */
export const findLink = (root: HTMLElement, range: Range): HTMLAnchorElement | null => {
	if (!root.contains(range.commonAncestorContainer)) {
		return null;
	}

	const own = findAncestor(root, range.commonAncestorContainer, 'A');

	if (own || range.collapsed) {
		return own as HTMLAnchorElement | null;
	}

	const links = new Set(getSelectedTexts(range).map(({ text }) => findAncestor(root, text, 'A')));
	const [link] = links;

	return links.size === 1 ? (link ?? null) as HTMLAnchorElement | null : null;
};
