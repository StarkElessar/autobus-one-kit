import { hasContentBeside } from './has-content-beside';
import { indexOf } from './index-of';
import { pruneEdge } from './prune-edge';
import { splitAt } from './split-at';

/** Делит top так, что в нём остаётся только этот узел. Возвращает часть с узлом. */
export const isolate = (top: HTMLElement, node: ChildNode): HTMLElement => {
	let middle = top;

	if (hasContentBeside(top, node, 'previousSibling') && node.parentNode) {
		middle = splitAt(top, node.parentNode, indexOf(node));
		pruneEdge(top, 'lastChild');
	}

	if (hasContentBeside(middle, node, 'nextSibling') && node.parentNode) {
		pruneEdge(splitAt(middle, node.parentNode, indexOf(node) + 1), 'firstChild');
	}

	return middle;
};
