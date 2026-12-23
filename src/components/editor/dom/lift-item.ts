import { fillEmpty } from './fill-empty';
import { hasContent } from './has-content';
import { isElement } from './is-element';
import { isolate } from './isolate';
import { mergeLists } from './merge-lists';
import { wrapLines } from './wrap-lines';

/** Пункт, от которого остался только вложенный список: внутренние пункты встают на его место. */
const dropHollowItems = (list: Element | null): void => {
	const item = isElement(list, 'UL', 'OL') ? list.firstElementChild : null;
	const content = item ? [...item.childNodes].filter(hasContent) : [];
	const inner = content.length === 1 ? content[0] : null;

	if (list && item && isElement(item, 'LI') && isElement(inner, 'UL', 'OL')) {
		if (inner.localName === list.localName || !item.nextElementSibling) {
			item.replaceWith(...inner.childNodes);
		}
	}
};

/** Выводит пункт из всех списков, в которые он вложен: его строки становятся абзацами. */
export const liftItem = (root: HTMLElement, item: HTMLElement): HTMLElement[] => {
	let top = item;

	while (top.parentElement && top.parentElement !== root && isElement(top.parentElement, 'UL', 'OL', 'LI')) {
		top = top.parentElement;
	}

	if (!hasContent(item)) {
		fillEmpty(item);
	}

	wrapLines(item);

	const { nextElementSibling: neighbour } = top;
	const own = isolate(top, item);
	const rest = own.nextElementSibling;
	const blocks = [...item.childNodes].filter((node): node is HTMLElement => node instanceof HTMLElement);
	own.replaceWith(...blocks);

	if (rest !== neighbour) {
		dropHollowItems(rest);
	}

	const last = blocks[blocks.length - 1];

	// вложенный список и остаток внешнего теперь стоят подряд
	if (isElement(last, 'UL', 'OL')) {
		mergeLists(last);
	}

	return blocks;
};
