import { isElement } from './is-element';
import { isLayoutText } from './is-layout-text';

const nextNode = (node: Node): ChildNode | null => {
	let next = node.nextSibling;

	while (next && isLayoutText(next)) {
		next = next.nextSibling;
	}

	return next;
};

const previousNode = (node: Node): ChildNode | null => {
	let previous = node.previousSibling;

	while (previous && isLayoutText(previous)) {
		previous = previous.previousSibling;
	}

	return previous;
};

/** Соседние списки того же вида становятся одним. */
export const mergeLists = (list: HTMLElement): void => {
	if (!list.isConnected && !list.parentNode) {
		return;
	}

	const next = nextNode(list);

	if (isElement(next, list.tagName)) {
		list.append(...next.childNodes);
		next.remove();
	}

	const previous = previousNode(list);

	if (isElement(previous, list.tagName)) {
		previous.append(...list.childNodes);
		list.remove();
	}
};
