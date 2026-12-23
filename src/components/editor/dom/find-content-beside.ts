import { hasContent } from './has-content';

/** Ближайшее содержимое перед узлом или после него, не выходя из top. */
export const findContentBeside = (top: Node, node: Node, side: 'previousSibling' | 'nextSibling'): ChildNode | null => {
	for (let current: Node | null = node; current && current !== top; current = current.parentNode) {
		for (let sibling = current[side]; sibling; sibling = sibling[side]) {
			if (hasContent(sibling)) {
				return sibling;
			}
		}
	}

	return null;
};
