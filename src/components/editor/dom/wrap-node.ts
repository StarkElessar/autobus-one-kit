/** Ставит вокруг узла новый тег. */
export const wrapNode = (node: ChildNode, tag: string): HTMLElement => {
	const element = document.createElement(tag);
	node.replaceWith(element);
	element.append(node);

	return element;
};
