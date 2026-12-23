import { getIndentTargets } from './get-indent-targets';
import { hasContent } from './has-content';
import { isElement } from './is-element';
import { keepRange } from './keep-range';
import { shiftBlock } from './shift-block';

/** Список, в который ляжет пункт: он уже есть в конце прошлого пункта или появляется там. */
const getInnerList = (previous: HTMLElement, kind: string): HTMLElement => {
	if (isElement(previous, 'UL', 'OL')) {
		return previous;
	}

	const last = [...previous.childNodes].reverse().find(hasContent);

	if (isElement(last, 'UL', 'OL') && last.localName === kind) {
		return last;
	}

	const list = document.createElement(kind);
	previous.append(list);

	return list;
};

/** Сдвигает абзацы вправо, а пункты вкладывает в предыдущий пункт. Перед первым пунктом вкладывать некуда: едет весь список. */
export const indent = (root: HTMLElement, range: Range): void => {
	if (!root.contains(range.commonAncestorContainer)) {
		return;
	}

	const { items, blocks } = getIndentTargets(root, range);
	const restore = keepRange(root, range);
	const shifted = new Set<HTMLElement>();

	for (const block of blocks) {
		shiftBlock(block, 1);
	}

	for (const item of items) {
		const { parentElement: list, previousElementSibling: previous } = item;

		if (!list || shifted.has(list)) {
			continue;
		}

		if (previous instanceof HTMLElement) {
			getInnerList(previous, list.localName).append(item);
		}
		else {
			shiftBlock(list, 1);
			shifted.add(list);
		}
	}

	restore();
};
