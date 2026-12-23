import { isBlock } from './is-block';
import { isolate } from './isolate';
import { unwrap } from './unwrap';

/**
 * Снимает с узла то, что нашли у строчных предков. Соседи узла остаются оформленными: предок делится.
 * `strip` убирает лишнее с элемента, пустой `span` и сам тег оформления потом пропадают.
 */
export const stripInline = (
	root: HTMLElement,
	node: ChildNode,
	isStyled: (element: HTMLElement) => boolean,
	strip: (element: HTMLElement) => boolean
): void => {
	let parent = node.parentElement;

	while (parent && parent !== root && !isBlock(parent)) {
		if (isStyled(parent)) {
			const own = isolate(parent, node);

			parent = own.parentElement;

			if (strip(own)) {
				unwrap(own);
			}
		}
		else {
			parent = parent.parentElement;
		}
	}
};
