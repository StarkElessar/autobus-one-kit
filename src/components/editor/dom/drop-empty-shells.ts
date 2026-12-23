import { hasContent } from './has-content';
import { isBlock } from './is-block';

/** Убирает опустевшие строчные теги вокруг узла, до блока. */
export const dropEmptyShells = (root: HTMLElement, node: Node): void => {
	let current: Node | null = node;

	while (current && current !== root && !isBlock(current) && !hasContent(current)) {
		const { parentNode }: Node = current;
		(current as ChildNode).remove();
		current = parentNode;
	}
};
