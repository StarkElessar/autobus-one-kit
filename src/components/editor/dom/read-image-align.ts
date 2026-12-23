import type { EditorAlign } from './dom-types';

/** Как стоит картинка: прижата к краю с обтеканием или по центру отдельной строкой. */
export const readImageAlign = (image: HTMLImageElement): EditorAlign | null => {
	const { float, display, marginLeft, marginRight } = image.style;
	const side = float || image.getAttribute('align')?.toLowerCase();

	if (side === 'left' || side === 'right') {
		return side;
	}

	return display === 'block' && marginLeft === 'auto' && marginRight === 'auto' ? 'center' : null;
};
