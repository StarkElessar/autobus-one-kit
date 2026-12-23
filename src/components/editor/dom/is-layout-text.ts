import { isBlock } from './is-block';
import { isElement } from './is-element';

const isSpaces = (node: Node | null | undefined): node is Text => node instanceof Text && /^[ \t\r\n]*$/.test(node.data);

const isEdge = (node: Node, side: 'previousSibling' | 'nextSibling'): boolean => {
	let sibling = node[side];

	while (isSpaces(sibling)) {
		sibling = sibling[side];
	}

	return !sibling || isBlock(sibling) || isElement(sibling, 'BR');
};

/** Переводы строк и отступы между блоками: на экране их нет. */
export const isLayoutText = (node: Node | null | undefined): boolean => (
	isSpaces(node) && isEdge(node, 'previousSibling') && isEdge(node, 'nextSibling')
);
