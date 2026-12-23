import { isBlockNode } from './is-block-node';

/** Граница между двумя абзацами, которые ещё не обёрнуты. */
export const runGapTag = 'autobus-gap';

const isBlankText = (node: ChildNode): boolean => node instanceof Text && !/[^ \t\r\n\f]/.test(node.data);

/** На экране ничего нет: комментарий или то, что вырежет очистка. */
const isInvisible = (node: ChildNode): boolean => (
	node instanceof Comment || isBlankText(node) || node instanceof Element && node.matches('script, style, link, meta, title')
);

const wrapIn = (container: HTMLElement): void => {
	let run: ChildNode[] = [];

	const flush = () => {
		if (run.some((node) => !isInvisible(node))) {
			const paragraph = container.ownerDocument.createElement('p');
			run[0]?.before(paragraph);
			paragraph.append(...run);
		}

		run = [];
	};

	for (const node of [...container.childNodes]) {
		if (isBlockNode(node) || node instanceof Element && node.localName === runGapTag) {
			flush();
		}
		else {
			run.push(node);
		}
	}

	flush();
};

/** Голый текст рядом с блоками: каждый его кусок это абзац. */
export const wrapRuns = (root: HTMLElement): void => {
	for (const container of [root, ...root.querySelectorAll('blockquote')]) {
		wrapIn(container);
	}
};
