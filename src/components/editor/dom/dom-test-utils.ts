import { readHtml } from './read-html';

export type Command = (root: HTMLElement, range: Range) => void;

const roots: HTMLElement[] = [];

/** Уберёт со страницы после теста. */
export const keep = (...elements: HTMLElement[]): void => {
	roots.push(...elements);
};

export const closeAll = (): void => {
	for (const root of roots.splice(0)) {
		root.remove();
	}
};

export const same = (html: string): string => {
	const box = document.createElement('div');
	box.innerHTML = html;

	for (const element of box.querySelectorAll<HTMLElement>('[style]')) {
		element.style.cssText = element.style.cssText.split(';').map((part) => part.trim()).filter(Boolean).sort().join('; ');
	}

	return box.innerHTML;
};

export const html = (nodes: Node): string => {
	const box = document.createElement('div');
	box.append(nodes);

	return box.innerHTML;
};

/** Ставит выделение на месте скобок. Скобки между тегами дают место в самом элементе, а не в тексте. */
export const open = (marked: string): { root: HTMLElement; range: Range } => {
	const root = document.createElement('div');
	root.innerHTML = marked;
	document.body.append(root);
	keep(root);

	const range = document.createRange();

	for (const [symbol, edge] of [['[', 'setStart'], [']', 'setEnd']] as const) {
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

		while (walker.nextNode()) {
			const text = walker.currentNode as Text;
			const offset = text.data.indexOf(symbol);

			if (offset < 0) {
				continue;
			}

			text.deleteData(offset, 1);

			if (text.data === '') {
				const parent = text.parentNode as Node;
				const index = [...parent.childNodes].indexOf(text);
				text.remove();
				range[edge](parent, index);
			}
			else {
				range[edge](text, offset);
			}

			break;
		}
	}

	return { root, range };
};

export const run = (marked: string, command: Command): { root: HTMLElement; range: Range; result: string } => {
	const { root, range } = open(marked);
	command(root, range);

	return { root, range, result: same(readHtml(root)) };
};
