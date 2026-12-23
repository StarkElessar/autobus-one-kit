/** Текст от начала содержимого до этого места. */
export const getTextBefore = (root: Node, range: Range): string => {
	const before = document.createRange();
	before.setStart(root, 0);
	before.setEnd(range.startContainer, range.startOffset);

	return before.toString();
};
