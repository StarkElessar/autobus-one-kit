import { isElement } from './is-element';

const isSameShell = (first: Element, second: Element): boolean => first.cloneNode(false).isEqualNode(second.cloneNode(false));

const isMergeable = (node: Node | null): node is HTMLElement => (
	isElement(node, 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'SUB', 'SUP')
	|| isElement(node, 'SPAN', 'A') && (node.hasAttribute('style') || node.hasAttribute('href'))
);

const mergeWithPrevious = (node: Node | null): void => {
	const previous = node?.previousSibling ?? null;

	if (!isMergeable(node) || !isMergeable(previous) || node.id || !isSameShell(previous, node)) {
		return;
	}

	const { firstChild } = node;
	previous.append(...node.childNodes);
	node.remove();
	mergeWithPrevious(firstChild);
};

/** Склеивает одинаковые соседние теги вокруг этих узлов: `<strong>а</strong><strong>б</strong>` это `<strong>аб</strong>`. */
export const mergeShells = (root: Node, texts: readonly Text[]): void => {
	for (const text of texts) {
		const shells: Element[] = [];

		for (let parent = text.parentElement; parent && parent !== root; parent = parent.parentElement) {
			shells.unshift(parent);
		}

		for (const shell of shells) {
			mergeWithPrevious(shell);
		}

		for (let parent = text.parentElement; parent && parent !== root; parent = parent.parentElement) {
			mergeWithPrevious(parent.nextSibling);
		}
	}
};
