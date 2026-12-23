import { isRangeInside } from './is-range-inside';

/** Место в тексте под указателем. */
export const findDropRange = (root: HTMLElement, x: number, y: number): Range | null => {
	const range = document.createRange();

	// Safari до 26 знает только старый способ
	if ('caretPositionFromPoint' in document) {
		const position = document.caretPositionFromPoint(x, y);

		if (!position) {
			return null;
		}

		range.setStart(position.offsetNode, position.offset);
	}
	else {
		// eslint-disable-next-line @typescript-eslint/no-deprecated
		const place = (document as Document).caretRangeFromPoint(x, y);

		if (!place) {
			return null;
		}

		range.setStart(place.startContainer, place.startOffset);
	}

	range.collapse(true);

	return isRangeInside(root, range) ? range : null;
};
