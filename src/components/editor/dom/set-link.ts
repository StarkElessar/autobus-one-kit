import { deleteSelection } from './delete-selection';
import type { EditorLine } from './dom-types';
import { findLink } from './find-link';
import { getLines } from './get-lines';
import { hasContent } from './has-content';
import { readLinkText } from './read-link-text';
import { unwrap } from './unwrap';

export interface EditorLink {
	href: string;
	/** `null` или прежний текст: то, что внутри ссылки, не меняется. */
	text: string | null;
	title: string;
	blank: boolean;
}

const applyAttributes = (link: HTMLAnchorElement, { href, title, blank }: EditorLink): void => {
	link.setAttribute('href', href);

	if (title === '') {
		link.removeAttribute('title');
	}
	else {
		link.title = title;
	}

	if (blank) {
		link.target = '_blank';
	}
	else if (link.target === '_blank') {
		link.removeAttribute('target');
	}
};

/** Часть строки, которая попала в выделение. */
const cropToLine = (range: Range, { nodes }: EditorLine): Range | null => {
	const first = nodes[0];
	const last = nodes[nodes.length - 1];

	if (!first || !last) {
		return null;
	}

	const part = document.createRange();
	part.setStartBefore(first);
	part.setEndAfter(last);

	if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
		part.setStart(range.startContainer, range.startOffset);
	}

	if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) {
		part.setEnd(range.endContainer, range.endOffset);
	}

	return part.collapsed ? null : part;
};

/** Меняет ссылку под курсором или делает ссылкой выделенное. Без выделения вставляет её текст. */
export const setLink = (root: HTMLElement, range: Range, options: EditorLink): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const { text, href } = options;
	const isSameText = text === null || text === readLinkText(root, range);
	const current = findLink(root, range);

	if (current) {
		applyAttributes(current, options);

		if (!isSameText) {
			current.textContent = text === '' ? href : text;
		}

		range.selectNodeContents(current);

		return;
	}

	const links: HTMLAnchorElement[] = [];

	if (range.collapsed || !isSameText) {
		const link = document.createElement('a');
		link.textContent = text ?? '';

		if (link.textContent === '') {
			link.textContent = href;
		}

		deleteSelection(root, range);
		range.insertNode(link);
		links.push(link);
	}
	else {
		// выделение держим копиями: вырезание сбивает живой Range
		const parts = getLines(root, range).flatMap((line) => cropToLine(range, line) ?? []);

		for (const part of parts) {
			const link = document.createElement('a');
			link.append(part.extractContents());
			part.insertNode(link);

			for (const inner of link.querySelectorAll('a')) {
				unwrap(inner);
			}

			for (const side of [link.previousSibling, link.nextSibling]) {
				if (side && !hasContent(side)) {
					side.remove();
				}
			}

			links.push(link);
		}
	}

	const first = links[0];
	const last = links[links.length - 1];

	for (const link of links) {
		applyAttributes(link, options);
	}

	if (first && last) {
		range.setStart(first, 0);
		range.setEnd(last, last.childNodes.length);
	}
};
