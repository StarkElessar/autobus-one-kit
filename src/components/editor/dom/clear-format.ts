import { getLineItems } from './get-line-items';
import { getLines } from './get-lines';
import { getTextRun } from './get-text-run';
import { hasContentBeside } from './has-content-beside';
import { isElement } from './is-element';
import { keepRange } from './keep-range';
import { liftItem } from './lift-item';
import { selectTexts } from './select-texts';
import { splitSelectedTexts } from './split-selected-texts';
import { stripInline } from './strip-inline';

const isStyling = (element: HTMLElement): boolean => isElement(
	element,
	'STRONG',
	'B',
	'EM',
	'I',
	'U',
	'S',
	'STRIKE',
	'DEL',
	'SUB',
	'SUP',
	'SPAN',
	'FONT',
	'BIG',
	'SMALL',
	'MARK',
	'TT'
);

const dropStyles = (element: HTMLElement): void => {
	const { width } = element.style;

	for (const name of ['style', 'class', 'align', 'bgcolor']) {
		element.removeAttribute(name);
	}

	// ширина столбцов это устройство таблицы, а не оформление текста
	if (width !== '' && isElement(element, 'TABLE', 'TD', 'TH')) {
		element.style.width = width;
	}
};

/** Убирает оформление: у букв теги и цвета, у блоков стили и классы, пункты списка становятся абзацами. */
export const clearFormat = (root: HTMLElement, range: Range): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const lines = getLines(root, range);
	const scope = range.cloneRange();
	const restore = keepRange(root, range);

	if (range.collapsed) {
		const place = lines[0]?.nodes[0] ?? lines[0]?.end;
		const nodes = place ? getTextRun(place) : [];
		const last = nodes[nodes.length - 1];

		if (nodes[0] && last) {
			scope.setStartBefore(nodes[0]);
			scope.setEndAfter(last);
		}
	}

	const texts = splitSelectedTexts(scope);

	for (const text of texts) {
		stripInline(root, text, isStyling, () => true);

		const { parentElement: parent } = text;

		if (isElement(parent, 'A')) {
			dropStyles(parent);
		}
	}

	const first = texts[0];
	const last = texts[texts.length - 1];

	for (const { container } of lines) {
		for (let block = container; block !== root; block = block.parentElement ?? root) {
			// таблицу вокруг одного слова не трогаем: чистим сам абзац и то, что выделено целиком
			const isCovered = first !== undefined && last !== undefined
				&& (!block.contains(first) || !hasContentBeside(block, first, 'previousSibling'))
				&& (!block.contains(last) || !hasContentBeside(block, last, 'nextSibling'));

			if (block === container || isCovered) {
				dropStyles(block);
			}
		}
	}

	for (const item of getLineItems(root, lines).reverse()) {
		liftItem(root, item);
	}

	if (range.collapsed) {
		restore();
		root.normalize();
	}
	else {
		selectTexts(root, range, texts);
	}
};
