import { findContentBeside } from './find-content-beside';

/** Есть ли внутри top что-то перед узлом или после него. */
export const hasContentBeside = (top: Node, node: Node, side: 'previousSibling' | 'nextSibling'): boolean => (
	findContentBeside(top, node, side) !== null
);
