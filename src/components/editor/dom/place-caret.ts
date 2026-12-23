/** Ставит курсор в начало или конец содержимого узла. */
export const placeCaret = (range: Range, node: Node, edge: 'start' | 'end'): void => {
	let leaf = node;

	while (leaf.hasChildNodes() && !(leaf instanceof Element && leaf.matches('select, video, audio, object'))) {
		leaf = (edge === 'start' ? leaf.firstChild : leaf.lastChild) ?? leaf;
	}

	if (leaf instanceof Text) {
		range.setStart(leaf, edge === 'start' ? 0 : leaf.length);
	}
	else if (leaf instanceof Comment) {
		range.setStartBefore(leaf);
	}
	else if (leaf instanceof HTMLElement && leaf.matches('br, img, hr, video, audio, iframe, object, embed, input, select, svg, canvas')) {
		// перед переносом, а не после него: после него уже следующая строка
		if (edge === 'start' || leaf instanceof HTMLBRElement) {
			range.setStartBefore(leaf);
		}
		else {
			range.setStartAfter(leaf);
		}
	}
	else {
		range.setStart(leaf, 0);
	}

	range.collapse(true);
};
