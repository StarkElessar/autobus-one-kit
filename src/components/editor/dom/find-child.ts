/** Прямой ребёнок блока, в котором лежит узел. `null`: это сам блок. */
export const findChild = (block: Node, node: Node): ChildNode | null => {
	let current: Node | null = node;

	while (current && current !== block && current.parentNode !== block) {
		current = current.parentNode;
	}

	return current === block ? null : current as ChildNode | null;
};
