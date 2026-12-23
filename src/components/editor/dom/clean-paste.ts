import { sanitizeHtml } from '#internal/html/sanitize-html';

import { convertWordLists } from './convert-word-lists';
import type { EditorFormat } from './dom-types';
import { dropComments } from './drop-comments';
import { findAncestor } from './find-ancestor';
import { hasContent } from './has-content';
import { isBlock } from './is-block';
import { isElement } from './is-element';
import { isFormatted } from './is-formatted';
import { isLayoutText } from './is-layout-text';
import { mergeShells } from './merge-shells';
import { unwrap } from './unwrap';
import { wrapNode } from './wrap-node';

const keptAttributes: Record<string, readonly string[]> = {
	A: ['href', 'title', 'target'],
	IMG: ['src', 'alt', 'title', 'width', 'height'],
	TD: ['colspan', 'rowspan'],
	TH: ['colspan', 'rowspan']
};

const keptTags = new Set([
	'P', 'BR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'CAPTION',
	'A', 'IMG', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'SUB', 'SUP', 'BLOCKQUOTE', 'PRE', 'CODE', 'HR'
]);

/** Каким тегом остаётся оформление, которое было стилем, и где оно видно и без тега. */
const formats: readonly { format: EditorFormat; tag: string; implied: readonly string[] }[] = [
	{ format: 'bold', tag: 'strong', implied: ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TH'] },
	{ format: 'italic', tag: 'em', implied: [] },
	{ format: 'underline', tag: 'u', implied: ['A'] }
];

/** Блок, которого в тексте не остаётся: внутри него только строка. */
const isLineBox = (node: Node): boolean => (
	isBlock(node) && !keptTags.has(node.tagName) && ![...node.children].some(isBlock)
);

/** Снимает блок внутри пункта или ячейки, строка остаётся отдельной. */
const unwrapLine = (box: HTMLElement): void => {
	const { previousSibling: previous, nextSibling: next } = box;

	if (previous && !isBlock(previous) && !isElement(previous, 'BR')) {
		box.before(document.createElement('br'));
	}

	// перенос в конце блока сам заканчивает строку, а перенос после блока это ещё одна, пустая
	if (next && !isBlock(next) && !isElement(box.lastChild, 'BR')) {
		box.after(document.createElement('br'));
	}

	unwrap(box);
};

const cleanElement = (element: HTMLElement): void => {
	// Google Docs оборачивает в <b> всё, что скопировали
	const isPlainBold = isElement(element, 'B', 'STRONG') && /^(?:normal|400)$/.test(element.style.fontWeight);

	if (isElement(element, 'IMG') && !/^(?:https?:|data:|blob:|\/|\.|[^:]*$)/i.test(element.getAttribute('src') ?? 'file:')) {
		element.remove();

		return;
	}

	// div с одним текстом это абзац, а внутри пункта или ячейки строка
	if (isLineBox(element)) {
		if (hasContent(element) && isElement(element.parentElement, 'LI', 'TD', 'TH', 'P')) {
			unwrapLine(element);
		}
		else if (hasContent(element)) {
			const paragraph = document.createElement('p');
			paragraph.append(...element.childNodes);
			element.replaceWith(paragraph);
		}
		else {
			element.remove();
		}

		return;
	}

	if (!keptTags.has(element.tagName) || isPlainBold || isElement(element, 'A') && !element.hasAttribute('href')) {
		unwrap(element);

		return;
	}

	for (const { name } of [...element.attributes]) {
		if (!keptAttributes[element.tagName]?.includes(name)) {
			element.removeAttribute(name);
		}
	}
};

/** Чистая вставка: остаются смысл и строение текста, стили, классы, цвета и шрифты нет. */
export const cleanPaste = (html: string): DocumentFragment => {
	const fragment = sanitizeHtml(html);
	dropComments(fragment);
	convertWordLists(fragment);

	const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
	const texts: Text[] = [];

	while (walker.nextNode()) {
		texts.push(walker.currentNode as Text);
	}

	for (const text of texts) {
		if (isLayoutText(text)) {
			text.remove();
		}
		else if (!text.parentElement?.closest('pre')) {
			// переносы строк в исходнике Word это просто пробелы
			text.data = text.data.replace(/[\t\r\n ]+/g, ' ');
		}
	}

	// стили сейчас пропадут, смысл из них остаётся тегами
	const styled = formats.map(({ format, tag, implied }) => ({
		format,
		tag,
		texts: texts.filter((text) => isFormatted(fragment, text, format) && !findAncestor(fragment, text, ...implied))
	}));

	// изнутри наружу: к родителю приходим, когда дети уже чистые
	for (const element of [...fragment.querySelectorAll<HTMLElement>('*')].reverse()) {
		cleanElement(element);
	}

	for (const { format, tag, texts: own } of styled) {
		for (const text of own) {
			if (!isFormatted(fragment, text, format)) {
				wrapNode(text, tag);
			}
		}
	}

	mergeShells(fragment, texts);

	return fragment;
};
