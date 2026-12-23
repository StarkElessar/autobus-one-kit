import { isBlock } from './is-block';
import { isLayoutText } from './is-layout-text';
import { wrapNode } from './wrap-node';

/**
 * Оформление задано целому блоку, а снять его нужно с этого текста: переносит его на остальное содержимое блока.
 * `take` убирает оформление с блока и возвращает функцию, которая ставит его на другой элемент, `null`: на блоке его нет.
 */
export const lowerStyle = (
	root: HTMLElement,
	text: Text,
	take: (block: HTMLElement) => ((element: HTMLElement) => void) | null
): void => {
	const path: HTMLElement[] = [];

	for (let parent = text.parentElement; parent && parent !== root; parent = parent.parentElement) {
		path.unshift(parent);
	}

	// снаружи внутрь: вложенный блок получает оформление от внешнего и отдаёт его дальше
	for (const block of path.filter((element) => isBlock(element))) {
		const put = take(block);

		if (!put) {
			continue;
		}

		for (const child of [...block.childNodes]) {
			if (child instanceof HTMLElement && child.hasChildNodes()) {
				put(child);
			}
			else if (child instanceof Text && child !== text && child.data !== '' && !isLayoutText(child)) {
				put(wrapNode(child, 'span'));
			}
		}
	}
};
