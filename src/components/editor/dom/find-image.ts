/** Картинка, если выделена ровно она одна. */
export const findImage = (root: HTMLElement, range: Range): HTMLImageElement | null => {
	const { startContainer, startOffset, endContainer, endOffset } = range;

	if (startContainer !== endContainer || endOffset !== startOffset + 1 || !root.contains(startContainer)) {
		return null;
	}

	const node = startContainer.childNodes[startOffset];

	return node instanceof HTMLImageElement ? node : null;
};
