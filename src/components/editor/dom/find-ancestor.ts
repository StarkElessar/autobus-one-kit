/** Ближайший предок с этим тегом внутри root, сам узел тоже считается. */
export const findAncestor = (root: Node, node: Node, ...tags: string[]): HTMLElement | null => {
	for (let current: Node | null = node; current && current !== root; current = current.parentNode) {
		if (current instanceof HTMLElement && tags.includes(current.tagName)) {
			return current;
		}
	}

	return null;
};
