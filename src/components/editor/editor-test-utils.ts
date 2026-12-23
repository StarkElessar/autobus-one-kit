import { expect, type Mock, vi } from 'vitest';

export interface PasteContent {
	html?: string | undefined;
	text?: string | undefined;
	files?: readonly File[] | undefined;
}

interface TextMatch {
	node: Text;
	offset: number;
}

interface ValueMock {
	readonly mock: {
		readonly calls: readonly (readonly unknown[])[];
	};
}

interface Point {
	clientX: number;
	clientY: number;
}

const trapMarkers: string[] = [];

declare global {
	interface Window {
		__editorTrap?: ((marker: string) => void) | undefined;
	}
}

export const waitFrame = async (count = 1): Promise<void> => {
	for (let index = 0; index < count; index++) {
		await new Promise<void>((resolve) => {
			requestAnimationFrame(() => {
				resolve();
			});
		});
	}
};

export const editorContent = (root: ParentNode = document): HTMLElement => {
	const element = root.querySelector<HTMLElement>('[data-editor-content]');

	if (!element) {
		throw new Error('Текст редактора не найден');
	}

	return element;
};

const textNodes = (root: Node): Text[] => {
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const nodes: Text[] = [];
	let current = walker.nextNode();

	while (current) {
		if (current instanceof Text) {
			nodes.push(current);
		}
		current = walker.nextNode();
	}

	return nodes;
};

const findText = (root: Node, text: string, occurrence = 0): TextMatch => {
	let seen = 0;

	for (const node of textNodes(root)) {
		let from = 0;

		for (;;) {
			const index = node.data.indexOf(text, from);

			if (index < 0) {
				break;
			}

			if (seen === occurrence) {
				return { node, offset: index };
			}

			seen += 1;
			from = index + 1;
		}
	}

	throw new Error(`Текст «${text}» не найден`);
};

const findSymbol = (root: Node, symbol: string): TextMatch => {
	for (const node of textNodes(root)) {
		const index = node.data.indexOf(symbol);

		if (index >= 0) {
			return { node, offset: index };
		}
	}

	throw new Error(`Символ «${symbol}» не найден`);
};

const applySelection = async (
	startNode: Node,
	startOffset: number,
	endNode: Node,
	endOffset: number,
	root: HTMLElement
): Promise<void> => {
	root.focus({ preventScroll: true });

	const selection = window.getSelection();

	if (!selection) {
		throw new Error('Выделение недоступно');
	}

	selection.removeAllRanges();
	const range = document.createRange();
	range.setStart(startNode, startOffset);
	range.setEnd(endNode, endOffset);
	selection.addRange(range);
	await waitFrame();
};

/** Убирает скобки из текста и ставит выделение между ними. */
export const selectByBrackets = async (root: HTMLElement = editorContent()): Promise<void> => {
	const open = findSymbol(root, '[');
	const close = findSymbol(root, ']');
	let startNode: Node = open.node;
	let startOffset = open.offset;
	let endNode: Node = close.node;
	let endOffset: number;

	if (open.node === close.node) {
		const data = open.node.data;
		open.node.data = data.slice(0, open.offset) + data.slice(open.offset + 1, close.offset) + data.slice(close.offset + 1);
		endOffset = close.offset - 1;
	}
	else {
		close.node.data = close.node.data.slice(0, close.offset) + close.node.data.slice(close.offset + 1);
		endOffset = close.offset;
		open.node.data = open.node.data.slice(0, open.offset) + open.node.data.slice(open.offset + 1);
		startOffset = open.offset;
	}

	const parent = startNode instanceof Text ? startNode.parentElement : null;

	if (parent && parent !== root && parent.textContent === '' && parent.children.length === 0) {
		if (startNode instanceof Text && startNode.data === '') {
			startNode.remove();
		}
		parent.append(document.createElement('br'));
		startNode = parent;
		startOffset = 0;
		endNode = parent;
		endOffset = 0;
	}
	else if (startNode === endNode && startNode instanceof Text && startNode.data === '') {
		const holder = startNode.parentNode;
		const index = holder ? Array.prototype.indexOf.call(holder.childNodes, startNode) : 0;

		startNode.remove();

		if (holder) {
			startNode = holder;
			endNode = holder;
			startOffset = index;
			endOffset = index;
		}
	}

	await applySelection(startNode, startOffset, endNode, endOffset, root);
};

export const selectAll = async (root: HTMLElement = editorContent()): Promise<void> => {
	root.focus({ preventScroll: true });
	const selection = window.getSelection();

	if (!selection) {
		throw new Error('Выделение недоступно');
	}

	selection.removeAllRanges();
	const range = document.createRange();
	range.selectNodeContents(root);
	selection.addRange(range);
	await waitFrame();
};

export const selectContents = async (
	element: Element,
	root: HTMLElement = editorContent()
): Promise<void> => {
	root.focus({ preventScroll: true });
	const selection = window.getSelection();

	if (!selection) {
		throw new Error('Выделение недоступно');
	}

	selection.removeAllRanges();
	const range = document.createRange();
	range.selectNodeContents(element);
	selection.addRange(range);
	await waitFrame();
};

export const selectText = async (
	root: HTMLElement,
	text: string,
	occurrence = 0
): Promise<void> => {
	const match = findText(root, text, occurrence);

	await applySelection(match.node, match.offset, match.node, match.offset + text.length, root);
};

const escapeText = (value: string): string => value
	.replaceAll('&', '&amp;')
	.replaceAll('\u00a0', '&nbsp;')
	.replaceAll('<', '&lt;')
	.replaceAll('>', '&gt;');

const escapeAttribute = (value: string): string => value
	.replaceAll('&', '&amp;')
	.replaceAll('\u00a0', '&nbsp;')
	.replaceAll('"', '&quot;');

const styleOf = (element: Element): string => {
	if (!(element instanceof HTMLElement)) {
		return '';
	}

	return Array.from(element.style)
		.sort()
		.map((name) => `${name}:${element.style.getPropertyValue(name).trim()}`)
		.join(';');
};

export const parseHtml = (html: string): DocumentFragment => {
	const template = document.createElement('template');

	template.innerHTML = html;

	return template.content;
};

const canonicalNode = (node: Node): string => {
	if (node.nodeType === Node.TEXT_NODE) {
		return escapeText(node.textContent ?? '');
	}

	if (node.nodeType === Node.COMMENT_NODE) {
		return `<!--${node.textContent ?? ''}-->`;
	}

	if (!(node instanceof Element)) {
		return '';
	}

	const tag = node.tagName.toLowerCase();
	const attributes: string[] = [];

	for (const attribute of Array.from(node.attributes)) {
		if (attribute.name !== 'style') {
			attributes.push(`${attribute.name.toLowerCase()}="${escapeAttribute(attribute.value)}"`);
		}
	}

	const style = styleOf(node);

	if (style) {
		attributes.push(`style="${escapeAttribute(style)}"`);
	}

	attributes.sort();
	const content = Array.from(node.childNodes).map(canonicalNode).join('');
	const attrs = attributes.length > 0 ? ` ${attributes.join(' ')}` : '';

	return `<${tag}${attrs}>${content}</${tag}>`;
};

export const normalizeHtml = (html: string): string => {
	const fragment = parseHtml(html);

	return Array.from(fragment.childNodes).map(canonicalNode).join('');
};

export const expectHtml = (actual: string, expected: string): void => {
	expect(normalizeHtml(actual)).toBe(normalizeHtml(expected));
};

export const lastValueOrNull = (mock: ValueMock): string | null => {
	const calls = mock.mock.calls;
	const value = calls.length > 0 ? calls[calls.length - 1]?.[0] : undefined;

	return typeof value === 'string' ? value : null;
};

export const lastValue = (mock: ValueMock): string => {
	const value = lastValueOrNull(mock);

	if (value === null) {
		throw new Error('onValueChange ещё не вызывался');
	}

	return value;
};

const fillTransfer = (content: PasteContent): DataTransfer => {
	const dataTransfer = new DataTransfer();

	if (content.html !== undefined) {
		dataTransfer.setData('text/html', content.html);
	}

	if (content.text !== undefined) {
		dataTransfer.setData('text/plain', content.text);
	}

	for (const file of content.files ?? []) {
		dataTransfer.items.add(file);
	}

	return dataTransfer;
};

export const paste = (target: Element, content: PasteContent): ClipboardEvent => {
	const dataTransfer = fillTransfer(content);
	const event = new ClipboardEvent('paste', {
		bubbles: true,
		cancelable: true,
		clipboardData: dataTransfer
	});

	target.dispatchEvent(event);

	return event;
};

export const pasteHtml = (target: Element, html: string, text?: string): ClipboardEvent => paste(
	target,
	{ html, ...(text === undefined ? {} : { text }) }
);

export const pasteText = (target: Element, text: string): ClipboardEvent => paste(target, { text });

export const pasteFile = (target: Element, file: File): ClipboardEvent => paste(target, { files: [file] });

/** Enter экранной клавиатуры приходит с shiftKey, хотя Shift не нажимали. */
export const screenEnter = (target: Element): void => {
	const keyDown = new KeyboardEvent('keydown', {
		key: 'Enter',
		code: 'Enter',
		shiftKey: true,
		bubbles: true,
		cancelable: true
	});
	const allowed = target.dispatchEvent(keyDown);

	if (allowed) {
		target.dispatchEvent(new InputEvent('beforeinput', {
			inputType: 'insertLineBreak',
			bubbles: true,
			cancelable: true
		}));
	}
};

export const dispatchKeyDown = (target: Element, init: KeyboardEventInit): boolean => target.dispatchEvent(
	new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
);

export const pointAtText = (
	root: Node,
	text: string,
	occurrence = 0,
	atEnd = true
): Point => {
	const match = findText(root, text, occurrence);
	const start = match.offset + (atEnd ? text.length - 1 : 0);
	const range = document.createRange();

	range.setStart(match.node, start);
	range.setEnd(match.node, start + 1);
	const charRect = range.getBoundingClientRect();
	const fallback = match.node.parentElement?.getBoundingClientRect();
	const box = charRect.width > 0 && charRect.height > 0 ? charRect : fallback;

	if (!box) {
		throw new Error(`Место текста «${text}» не найдено`);
	}

	return {
		clientX: atEnd ? box.right - 1 : box.left + 1,
		clientY: box.top + box.height / 2
	};
};

export const drop = (target: Element, content: PasteContent, point?: Point): DragEvent => {
	const dataTransfer = fillTransfer(content);
	const over = point ? document.elementFromPoint(point.clientX, point.clientY) ?? target : target;
	const init: DragEventInit = {
		bubbles: true,
		cancelable: true,
		dataTransfer,
		...(point ?? {})
	};

	over.dispatchEvent(new DragEvent('dragenter', init));
	over.dispatchEvent(new DragEvent('dragover', init));
	const event = new DragEvent('drop', init);

	over.dispatchEvent(event);

	return event;
};

export const dropHtml = (target: Element, html: string, point?: Point, text?: string): DragEvent => drop(
	target,
	{ html, ...(text === undefined ? {} : { text }) },
	point
);

const selectionHtml = (range: Range, root: HTMLElement): string => {
	const holder = document.createElement('div');

	holder.append(range.cloneContents());
	let html = holder.innerHTML;
	let ancestor = range.commonAncestorContainer instanceof Element
		? range.commonAncestorContainer
		: range.commonAncestorContainer.parentElement;

	while (ancestor && ancestor !== root) {
		const tag = ancestor.tagName.toLowerCase();

		if (tag === 'strong' || tag === 'b' || tag === 'em' || tag === 'i' || tag === 'u') {
			html = `<${tag}>${html}</${tag}>`;
		}
		else if (tag === 'span') {
			const style = ancestor.getAttribute('style');
			const attrs = style ? ` style="${style}"` : '';

			html = `<span${attrs}>${html}</span>`;
		}

		ancestor = ancestor.parentElement;
	}

	return html;
};

export const dragSelectionToText = async (
	root: HTMLElement,
	targetText: string,
	atEnd = true
): Promise<void> => {
	const selection = window.getSelection();

	if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
		throw new Error('Нет выделения для перетаскивания');
	}

	const range = selection.getRangeAt(0);
	const html = selectionHtml(range, root);
	const text = selection.toString();
	const point = pointAtText(root, targetText, 0, atEnd);
	const dataTransfer = new DataTransfer();

	dataTransfer.setData('text/html', html);
	dataTransfer.setData('text/plain', text);
	const startElement = range.startContainer instanceof Element
		? range.startContainer
		: range.startContainer.parentElement ?? root;

	startElement.dispatchEvent(new DragEvent('dragstart', {
		bubbles: true,
		cancelable: true,
		dataTransfer
	}));

	const over = document.elementFromPoint(point.clientX, point.clientY) ?? root;
	const init: DragEventInit = {
		bubbles: true,
		cancelable: true,
		dataTransfer,
		...point
	};

	over.dispatchEvent(new DragEvent('dragenter', init));
	over.dispatchEvent(new DragEvent('dragover', init));
	over.dispatchEvent(new DragEvent('drop', init));
	await waitFrame();
};

export const installTrap = (): void => {
	trapMarkers.length = 0;
	window.__editorTrap = (marker) => {
		trapMarkers.push(marker);
	};
};

export const trapCalls = (): readonly string[] => [...trapMarkers];

export const removeTrap = (): void => {
	window.__editorTrap = undefined;
};

/** Терял ли текст фокус, хотя бы на миг: на телефоне за это время прячется клавиатура. */
export const watchBlur = (): Mock => {
	const onBlur = vi.fn();
	editorContent().addEventListener('blur', onBlur);

	return onBlur;
};
