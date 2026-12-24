import { isElement } from './is-element';
import { isLayoutText } from './is-layout-text';

const isSign = (span: Element): boolean => /mso-list:\s*ignore/i.test(span.getAttribute('style') ?? '');

const findSign = (paragraph: Element): Element | null => [...paragraph.querySelectorAll('span[style]')].find(isSign) ?? null;

/** Уровень пункта Word или 0, если это обычный абзац. */
const getLevel = (node: Node): number => {
	if (!isElement(node, 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DIV')) {
		return 0;
	}

	const level = /mso-list:[^;]*\blevel(\d+)/i.exec(node.getAttribute('style') ?? '')?.[1];

	if (level !== undefined) {
		return Number(level);
	}

	// стиль потерялся по дороге, но класс и значок остались
	return node.className.startsWith('MsoListParagraph') && findSign(node) ? 1 : 0;
};

/** Word кладёт в буфер не списки, а абзацы со значком и уровнем в стиле. Собирает из них настоящие списки. */
export const convertWordLists = (root: DocumentFragment | Element): void => {
	const items = [...root.querySelectorAll('[style*="mso-list" i], [class^="MsoListParagraph"]')];
	const parents = new Set(items.flatMap(({ parentNode }) => parentNode ?? []));

	for (const parent of parents) {
		// открытые списки, внешний первым
		let open: HTMLElement[] = [];

		for (const node of [...parent.childNodes]) {
			if (isLayoutText(node)) {
				continue;
			}

			const level = getLevel(node);

			if (level === 0) {
				open = [];
				continue;
			}

			const paragraph = node as HTMLElement;
			const sign = findSign(paragraph);
			const kind = /^\s*\(?(?:\d+|[a-zа-я]{1,5})[.)]/i.test(sign?.textContent ?? '') ? 'ol' : 'ul';
			sign?.remove();
			open = open.slice(0, level);

			let list: HTMLElement | undefined = open[level - 1];

			// на том же уровне сменился вид: это уже другой список
			if (list && list.localName !== kind) {
				open = open.slice(0, level - 1);
				list = undefined;
			}

			if (!list) {
				const outer = open[open.length - 1]?.lastElementChild;
				list = document.createElement(kind);

				if (outer) {
					outer.append(list);
				}
				else {
					paragraph.before(list);
				}

				// Word умеет начинать сразу со второго уровня, у нас это первый
				open = [...open, ...Array<HTMLElement>(level - open.length).fill(list)];
			}

			const item = document.createElement('li');
			item.append(...paragraph.childNodes);
			paragraph.remove();
			list.append(item);
		}
	}
};
