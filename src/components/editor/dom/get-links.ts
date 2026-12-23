import { findAncestor } from './find-ancestor';
import { getSelectedTexts } from './get-selected-texts';
import { intersectRange } from './intersect-range';

/** Все ссылки, которые задевает выделение, или та, в которой стоит курсор. Якорь без адреса это не ссылка. */
export const getLinks = (root: HTMLElement, range: Range): HTMLElement[] => {
	const { commonAncestorContainer: scope, collapsed } = range;

	if (!root.contains(scope)) {
		return [];
	}

	const own = findAncestor(root, scope, 'A');

	if (own || collapsed) {
		return own?.hasAttribute('href') ? [own] : [];
	}

	return [...root.querySelectorAll<HTMLElement>('a[href]')].filter((link) => {
		// у каждой ссылки смотрим только её кусок: сверять её со всем выделенным в длинном тексте долго
		const part = intersectRange(range, link);

		return part !== null && (
			getSelectedTexts(part).length > 0 || [...link.querySelectorAll('img')].some((image) => range.intersectsNode(image))
		);
	});
};
