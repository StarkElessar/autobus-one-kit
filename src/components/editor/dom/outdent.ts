import { getIndentTargets } from './get-indent-targets';
import { hasContent } from './has-content';
import { isBlock } from './is-block';
import { isElement } from './is-element';
import { isNestedItem } from './is-nested-item';
import { keepRange } from './keep-range';
import { mergeLists } from './merge-lists';
import { readShift, shiftBlock } from './shift-block';

/** Поднимает пункт на уровень выше. То, что стояло под ним, становится вложенным в него: на экране порядок прежний. */
const raiseItem = (item: HTMLElement): void => {
	const { parentElement: list } = item;
	const outer = list?.parentElement;

	if (!list || !outer) {
		return;
	}

	const rest = [...list.childNodes].slice([...list.childNodes].indexOf(item) + 1);
	const isInItem = isElement(outer, 'LI');
	// хвост внешнего пункта после списка тоже ниже поднятого
	const tail = isInItem ? [...outer.childNodes].slice([...outer.childNodes].indexOf(list) + 1) : [];

	if (rest.some(hasContent)) {
		const inner = list.cloneNode(false) as HTMLElement;
		inner.removeAttribute('id');
		inner.append(...rest);
		item.append(inner);
		mergeLists(inner);
	}

	const next = tail.find(hasContent);

	if (next && !isBlock(next) && !isBlock(item.lastChild)) {
		// строки разделял список, теперь его между ними нет
		item.append(document.createElement('br'));
	}

	item.append(...tail);
	(isInItem ? outer : list).after(item);

	if (list.children.length === 0) {
		list.remove();
	}

	if (isInItem && !hasContent(outer)) {
		outer.remove();
	}
};

/** Обратное к `indent`. */
export const outdent = (root: HTMLElement, range: Range): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const { items, blocks } = getIndentTargets(root, range);
	const restore = keepRange(root, range);
	const shifted = new Set<HTMLElement>();

	for (const block of blocks) {
		shiftBlock(block, -1);
	}

	for (const item of items) {
		const { parentElement: list } = item;

		if (!list || shifted.has(list)) {
			continue;
		}

		const isNested = isNestedItem(root, item);

		if (readShift(list) > 0 && (!item.previousElementSibling || !isNested)) {
			shiftBlock(list, -1);
			shifted.add(list);
		}
		else if (isNested) {
			raiseItem(item);
		}
	}

	restore();
};
