import { hasContent } from './has-content';
import { isElement } from './is-element';

/** Убирает пустые теги, которые остались на месте разреза. */
export const pruneEdge = (top: HTMLElement, side: 'firstChild' | 'lastChild'): void => {
	let edge = top;

	while (edge[side] instanceof HTMLElement && !isElement(edge, 'TABLE')) {
		edge = edge[side];
	}

	while (edge !== top && !hasContent(edge)) {
		const { parentElement } = edge;
		edge.remove();
		edge = parentElement ?? top;
	}
};
