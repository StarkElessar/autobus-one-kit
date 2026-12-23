import { isBlock } from './is-block';

/** Строчные узлы вокруг этого, от блока до блока: абзац, даже если его тега нет. */
export const getTextRun = (node: ChildNode): ChildNode[] => {
	let first = node;

	while (first.previousSibling && !isBlock(first.previousSibling)) {
		first = first.previousSibling;
	}

	const nodes: ChildNode[] = [];

	for (let next: ChildNode | null = first; next && !isBlock(next); next = next.nextSibling) {
		nodes.push(next);
	}

	return nodes;
};
