import { isBlock } from './is-block';

/** Ближайший блок вокруг узла или сам root. */
export const findBlock = (root: HTMLElement, node: Node): HTMLElement => {
	for (let current: Node | null = node; current && current !== root; current = current.parentNode) {
		if (isBlock(current)) {
			return current;
		}
	}

	return root;
};
