/** Номер узла среди детей родителя. */
export const indexOf = (node: ChildNode): number => {
	let index = 0;

	for (let previous = node.previousSibling; previous; previous = previous.previousSibling) {
		index += 1;
	}

	return index;
};
