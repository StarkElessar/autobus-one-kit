import type { EditorLine } from './dom-types';
import { indexOf } from './index-of';
import { isBlock } from './is-block';
import { isElement } from './is-element';
import { isLayoutText } from './is-layout-text';
import { isolate } from './isolate';
import { keepRange } from './keep-range';

/** Перенос внутри жирного делит его надвое: дальше строки это просто соседние узлы блока. */
const liftBreaks = (container: HTMLElement): void => {
	for (const mark of container.querySelectorAll('br')) {
		let top: HTMLElement = mark;

		while (top.parentElement && top.parentElement !== container && !isBlock(top.parentElement)) {
			top = top.parentElement;
		}

		if (top !== mark && top.parentElement === container) {
			isolate(top, mark).replaceWith(mark);
		}
	}
};

const splitToLines = (container: HTMLElement): (EditorLine | HTMLElement)[] => {
	const parts: (EditorLine | HTMLElement)[] = [];
	let nodes: ChildNode[] = [];

	const close = (end: HTMLBRElement | null) => {
		if (end || nodes.some((node) => !isLayoutText(node) && !(node instanceof Comment))) {
			parts.push({ container, nodes, end });
		}

		nodes = [];
	};

	for (const node of container.childNodes) {
		if (isBlock(node)) {
			close(null);
			parts.push(node);
		}
		else if (node instanceof HTMLBRElement) {
			close(node);
		}
		else {
			nodes.push(node);
		}
	}

	close(null);

	return parts;
};

/** Сдвигает границу внутрь, к самому тексту: начало следующего абзаца это ещё не его строка. */
const toText = (node: Node, side: 'firstChild' | 'lastChild'): Text | null => {
	let leaf = node;

	while (leaf[side]) {
		leaf = leaf[side];
	}

	return leaf instanceof Text ? leaf : null;
};

const isTouched = (range: Range, { container, nodes, end }: EditorLine): boolean => {
	const first = nodes[0] ?? end;
	const last = nodes[nodes.length - 1];

	if (!first) {
		return true;
	}

	const line = document.createRange();
	line.setStartBefore(first);
	line.setEnd(container, last ? indexOf(last) + 1 : indexOf(first));

	if (range.collapsed) {
		// у последней строки курсор может стоять и после её переноса
		if (end && !end.nextSibling) {
			line.setEndAfter(end);
		}

		return range.compareBoundaryPoints(Range.END_TO_START, line) <= 0 && range.compareBoundaryPoints(Range.START_TO_END, line) >= 0;
	}

	const firstText = toText(first, 'firstChild');
	const lastText = last ? toText(last, 'lastChild') : null;

	if (firstText) {
		line.setStart(firstText, 0);
	}

	if (lastText) {
		line.setEnd(lastText, lastText.length);
	}

	// выделение, которое только касается строки краем, её не задевает
	const isStartedBefore = range.compareBoundaryPoints(Range.END_TO_START, line) < (last ? 0 : 1);

	return isStartedBefore && range.compareBoundaryPoints(Range.START_TO_END, line) > 0;
};

/** Строки, которые задевает выделение, по порядку. В пустом блоке это одна строка без узлов. */
export const getLines = (root: HTMLElement, range: Range): EditorLine[] => {
	const lines: EditorLine[] = [];

	const visit = (container: HTMLElement) => {
		if (!range.intersectsNode(container) && container !== root) {
			return;
		}

		if (container.querySelector('br')) {
			const restore = keepRange(root, range);
			liftBreaks(container);
			restore();
		}

		const parts = splitToLines(container);

		if (parts.length === 0 && !isElement(container, 'UL', 'OL', 'TABLE', 'TBODY', 'THEAD', 'TFOOT', 'TR', 'COLGROUP', 'COL', 'HR')) {
			lines.push({ container, nodes: [], end: null });
		}

		for (const part of parts) {
			if (part instanceof HTMLElement) {
				visit(part);
			}
			else if (isTouched(range, part)) {
				lines.push(part);
			}
		}
	};

	visit(root);

	return lines;
};
