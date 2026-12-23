/** Часть выделения внутри узла. `null`: выделение его не задевает. */
export const intersectRange = (range: Range, node: Node): Range | null => {
	if (!range.intersectsNode(node)) {
		return null;
	}

	const part = document.createRange();
	part.selectNodeContents(node);

	if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
		part.setStart(range.startContainer, range.startOffset);
	}

	if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) {
		part.setEnd(range.endContainer, range.endOffset);
	}

	return part;
};
