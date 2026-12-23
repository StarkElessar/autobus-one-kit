import { findAncestor } from './find-ancestor';
import { findBlock } from './find-block';
import { isElement } from './is-element';

/** Место между строками или ячейками: текста там не бывает. */
const isInTableFrame = (root: HTMLElement, node: Node): boolean => (
	isElement(findBlock(root, node), 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR')
);

/** Строки можно склеить, если они не из разных ячеек таблицы и обе настоящие. */
export const isJoinable = (root: HTMLElement, first: Node, second: Node): boolean => (
	findAncestor(root, first, 'TD', 'TH', 'CAPTION') === findAncestor(root, second, 'TD', 'TH', 'CAPTION')
	&& !isInTableFrame(root, first)
	&& !isInTableFrame(root, second)
);
