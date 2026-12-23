import { isBlockNode } from './is-block-node';
import { wrapRuns } from './wrap-runs';

const synonyms: Partial<Record<string, string>> = { B: 'strong', I: 'em', STRIKE: 's', DEL: 's' };

const rename = (element: Element, tag: string): void => {
	const renamed = element.ownerDocument.createElement(tag);

	// не `setAttribute`: в чужом HTML бывают имена, которых он не принимает
	for (const attribute of [...element.attributes]) {
		element.removeAttributeNode(attribute);
		renamed.setAttributeNode(attribute);
	}

	renamed.append(...element.childNodes);
	element.replaceWith(renamed);
};

const sortAttributes = (element: Element): void => {
	const attributes = [...element.attributes].sort((first, second) => first.name < second.name ? -1 : 1);

	for (const attribute of attributes) {
		element.removeAttributeNode(attribute);
		element.setAttributeNode(attribute);
	}
};

const isPreformatted = (node: Node): boolean => node.parentElement?.closest('pre, textarea, [style*="white-space"]') !== null;

const getTexts = (root: HTMLElement): Text[] => {
	const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const texts: Text[] = [];

	while (walker.nextNode()) {
		if (!isPreformatted(walker.currentNode)) {
			texts.push(walker.currentNode as Text);
		}
	}

	return texts;
};

const isEdge = (node: Node | null): boolean => !node || isBlockNode(node) || node instanceof HTMLBRElement;

/** Пробел на краю жирного слова стоит и рядом с ним: выглядит так же, а в Markdown иначе не записать. */
const moveSpacesOut = (root: HTMLElement): void => {
	for (const element of [...root.querySelectorAll('strong, em, s')].reverse()) {
		const { firstChild, lastChild } = element;

		if (firstChild instanceof Text && firstChild.data.startsWith(' ')) {
			firstChild.data = firstChild.data.slice(1);
			element.before(' ');
		}

		if (lastChild instanceof Text && lastChild.data.endsWith(' ')) {
			lastChild.data = lastChild.data.slice(0, -1);
			element.after(' ');
		}
	}
};

/** Пробелы, которых не видно: подряд, на краях строки и между блоками. */
const collapseSpaces = (root: HTMLElement): void => {
	root.normalize();

	for (const text of getTexts(root)) {
		const { previousSibling, nextSibling, parentElement } = text;
		const isLine = parentElement === root || isBlockNode(parentElement);
		let data = text.data.replace(/[ \t\r\n\f]+/g, ' ');

		if (isEdge(previousSibling) && (previousSibling || isLine)) {
			data = data.replace(/^ /, '');
		}

		if (isEdge(nextSibling) && (nextSibling || isLine)) {
			data = data.replace(/ $/, '');
		}

		if (data === '') {
			text.remove();
		}
		else {
			text.data = data;
		}
	}
};

/**
 * Приводит дерево к одной записи, чтобы одинаковое на вид совпадало буквально: `<b>` это `<strong>`,
 * невидимых пробелов нет, голый текст стоит в абзаце, атрибуты ссылки и картинки идут по алфавиту.
 */
export const normalizeTree = (root: HTMLElement): HTMLElement => {
	for (const element of root.querySelectorAll('b, i, strike, del')) {
		rename(element, synonyms[element.tagName] ?? element.localName);
	}

	for (const image of root.querySelectorAll('img[alt=""]')) {
		image.removeAttribute('alt');
	}

	for (const element of root.querySelectorAll('[style=""], [class=""]')) {
		for (const name of ['style', 'class']) {
			if (element.getAttribute(name) === '') {
				element.removeAttribute(name);
			}
		}
	}

	for (const element of root.querySelectorAll('a, img')) {
		sortAttributes(element);
	}

	for (const cell of root.querySelectorAll<HTMLElement>('th[style], td[style]')) {
		const { textAlign } = cell.style;

		if (cell.style.length === 1 && textAlign !== '') {
			cell.setAttribute('style', `text-align: ${textAlign}`);
		}
	}

	for (const code of root.querySelectorAll('pre > code:only-child')) {
		// так редактор переносит строку
		for (const mark of code.querySelectorAll('br')) {
			mark.replaceWith('\n');
		}

		const { lastChild } = code;

		if (lastChild instanceof Text && !lastChild.data.endsWith('\n')) {
			lastChild.data += '\n';
		}
	}

	collapseSpaces(root);
	moveSpacesOut(root);
	collapseSpaces(root);

	wrapRuns(root);

	return root;
};
