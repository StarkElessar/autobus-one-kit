interface Point {
	node: Node;
	place: 'before' | 'after' | number;
}

/** Крайний узел внутри: снаружи теги могут разделиться, а он останется целым. */
const toLeaf = (node: Node, side: 'firstChild' | 'lastChild'): Node => {
	let leaf = node;

	while (leaf[side]) {
		leaf = leaf[side];
	}

	return leaf;
};

const toPoint = (container: Node, offset: number, isEnd: boolean): Point => {
	const { childNodes } = container;

	if (container instanceof Text || childNodes.length === 0) {
		return { node: container, place: offset };
	}

	// конец держится за узел перед ним, начало за узел после: соседи могут переехать
	const next = childNodes[offset];
	const previous = childNodes[offset - 1];

	if (previous && (isEnd || !next)) {
		return { node: toLeaf(previous, 'lastChild'), place: 'after' };
	}

	return { node: next ? toLeaf(next, 'firstChild') : container, place: 'before' };
};

/** Запоминает выделение по самим узлам: они переезжают целыми, а номера детей меняются. Возвращает функцию, которая его вернёт. */
export const keepRange = (root: HTMLElement, range: Range): () => void => {
	const { collapsed } = range;
	const start = toPoint(range.startContainer, range.startOffset, false);
	const end = collapsed ? start : toPoint(range.endContainer, range.endOffset, true);

	const place = ({ node, place: side }: Point, edge: 'Start' | 'End') => {
		if (node !== root && !root.contains(node)) {
			return;
		}

		if (typeof side === 'number') {
			range[`set${edge}`](node, side);
		}
		else if (node === root) {
			range[`set${edge}`](root, 0);
		}
		else {
			range[side === 'before' ? `set${edge}Before` as const : `set${edge}After` as const](node);
		}
	};

	return () => {
		place(start, 'Start');

		if (collapsed) {
			range.collapse(true);
		}
		else {
			place(end, 'End');
		}
	};
};
