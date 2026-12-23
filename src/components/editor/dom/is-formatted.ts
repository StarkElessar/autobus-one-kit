import type { EditorFormat } from './dom-types';
import { readFormat } from './read-format';

/** Оформлен ли текст в этом узле: решает ближайший предок, который что-то об этом говорит. */
export const isFormatted = (root: Node, node: Node, format: EditorFormat): boolean => {
	for (let current: Node | null = node; current && current !== root; current = current.parentNode) {
		const own = current instanceof HTMLElement ? readFormat(current, format) : null;

		if (own !== null) {
			return own;
		}
	}

	return false;
};
