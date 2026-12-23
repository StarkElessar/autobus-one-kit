import { createFiller } from './create-filler';
import type { EditorLine, EditorListKind } from './dom-types';
import { findAncestor } from './find-ancestor';
import { getLineItems } from './get-line-items';
import { getLines } from './get-lines';
import { isBlock } from './is-block';
import { isElement } from './is-element';
import { isLeafBlock } from './is-leaf-block';
import { isolate } from './isolate';
import { keepRange } from './keep-range';
import { liftItem } from './lift-item';
import { mergeLists } from './merge-lists';
import { placeCaret } from './place-caret';

const wrapLine = ({ container, nodes, end }: EditorLine, kind: EditorListKind): HTMLElement => {
	const list = document.createElement(kind);
	const item = document.createElement('li');
	const place = nodes[0] ?? end;
	list.append(item);

	if (place) {
		place.before(list);
	}
	else {
		container.append(list);
	}

	const previous = list.previousSibling;
	const before = previous?.previousSibling;

	// перенос перед списком лишний: блок и так начинается с новой строки. У пустой строки он единственный, его оставляем
	if (isElement(previous, 'BR') && before && !isBlock(before) && !isElement(before, 'BR')) {
		previous.remove();
	}

	item.append(...nodes);

	if (item.childNodes.length > 0) {
		end?.remove();
	}
	else {
		item.append(end ?? createFiller());
	}

	return list;
};

/** Список внутри абзаца не живёт: абзац делится вокруг него. */
const liftFromParagraph = (list: HTMLElement): void => {
	const { parentElement: parent } = list;

	if (parent && isElement(parent, 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DIV', 'PRE', 'ADDRESS', 'CENTER')) {
		isolate(parent, list).replaceWith(list);
	}
};

const renameList = (list: HTMLElement, kind: EditorListKind): void => {
	const renamed = document.createElement(kind);
	renamed.append(...list.childNodes);
	list.replaceWith(renamed);
	mergeLists(renamed);
};

/** Делает из строк пункты списка, из пунктов этого вида абзацы, у списков другого вида меняет вид. */
export const toggleList = (root: HTMLElement, range: Range, kind: EditorListKind): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const restore = keepRange(root, range);
	const lines = getLines(root, range);
	const items = getLineItems(root, lines);
	const outside = lines.filter(({ container }) => !findAncestor(root, container, 'LI'));
	const lists = [...new Set(items.flatMap(({ parentElement }) => parentElement ?? []))];

	if (outside.length === 0 && lists.every(({ localName }) => localName === kind)) {
		// от внутренних к внешним: внутренний пункт выходит раньше, чем разберут его родителя
		for (const item of items.reverse()) {
			liftItem(root, item);
		}

		restore();

		return;
	}

	for (const list of lists) {
		if (list.localName !== kind) {
			renameList(list, kind);
		}
	}

	// таблицу и цитату абзацем не считаем, поэтому спрашиваем до того, как внутрь попали списки
	const containers = outside.map(({ container }) => container);
	const paragraphs = new Set(containers.filter((container) => container !== root && isLeafBlock(container)));
	const created = outside.map((line) => ({ list: wrapLine(line, kind), container: line.container }));

	const item = created[0]?.list.firstElementChild;

	for (const { list, container } of created) {
		if (paragraphs.has(container)) {
			liftFromParagraph(list);
		}
	}

	for (const { list } of created) {
		mergeLists(list);
	}

	restore();

	// список вырос на пустом месте: держаться там было не за что
	if (item && range.collapsed && !item.contains(range.startContainer)) {
		placeCaret(range, item, 'start');
	}
};
