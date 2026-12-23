import { isBlockNode } from './is-block-node';
import { normalizeTree } from './normalize-tree';
import { parseMarkdown } from './parse-markdown';
import { readTree } from './read-tree';
import { type InlineOptions, writeInline } from './write-inline';

/** Прочитается ли эта запись обратно в тот же HTML. */
const isExact = (markdown: string, html: string): boolean => (
	normalizeTree(readTree(parseMarkdown(markdown))).innerHTML === html
);

const prefixLines = (text: string, first: string, rest: string): string => text
	.split('\n')
	.map((line, index) => index === 0 ? `${first}${line}` : line === '' ? rest.trimEnd() : `${rest}${line}`)
	.map((line) => line.trimEnd())
	.join('\n');

const writeCheckbox = (node: ChildNode | null): string | null => {
	if (!(node instanceof HTMLInputElement)) {
		return null;
	}

	const { outerHTML } = node;

	return outerHTML === '<input checked="" disabled="" type="checkbox">'
		? '[x]'
		: outerHTML === '<input disabled="" type="checkbox">' ? '[ ]' : null;
};

const writeItem = (item: Element, options: InlineOptions, separator: string): string => {
	const parts: string[] = [];
	const { firstChild: first } = item;
	// пункты через пустую строку: флажок стоит в первом абзаце
	const line = first instanceof HTMLParagraphElement ? first : item;
	const checkbox = writeCheckbox(line.firstChild);
	const nodes = [...item.childNodes];
	let run: ChildNode[] = [];

	const flush = () => {
		if (run.length > 0) {
			parts.push(writeInline(run, options));
			run = [];
		}
	};

	if (checkbox !== null) {
		nodes.shift();
		run = line === item ? [] : [...line.childNodes].slice(1);
		flush();
	}

	for (const node of nodes) {
		if (isBlockNode(node)) {
			flush();
			parts.push(writeBlock(node));
		}
		else {
			run.push(node);
		}
	}

	flush();

	return `${checkbox ?? ''}${parts.join(separator)}`;
};

const writeList = (list: Element, options: InlineOptions, isSecond: boolean): string | null => {
	const items = [...list.children];
	const isOrdered = list.tagName === 'OL';
	const isLoose = items.some((item) => [...item.children].some(({ tagName }) => tagName === 'P'));
	const separator = isLoose ? '\n\n' : '\n';
	const start = Number(list.getAttribute('start') ?? 1);

	if (items.some(({ tagName }) => tagName !== 'LI')) {
		return null;
	}

	return items
		.map((item, index) => {
			// два списка подряд различаются только знаком
			const marker = isOrdered ? `${String(start + index)}${isSecond ? ')' : '.'}` : isSecond ? '*' : '-';

			return prefixLines(writeItem(item, options, separator), `${marker} `, ' '.repeat(marker.length + 1));
		})
		.join(separator);
};

const alignRules: Partial<Record<string, string>> = { left: ':---', center: ':---:', right: '---:' };

const writeTable = (table: Element, options: InlineOptions): string | null => {
	const [header, ...rows] = table.querySelectorAll('tr');

	if (!header) {
		return null;
	}

	const writeRow = (cells: string[]) => `| ${cells.join(' | ')} |`;
	const writeCells = (row: Element) => writeRow([...row.children].map((cell) => (
		writeInline(cell.childNodes, { ...options, isSingleLine: true }).replace(/\|/g, '\\|')
	)));
	const rule = writeRow([...header.children].map((cell) => alignRules[(cell as HTMLElement).style.textAlign] ?? '---'));

	return [writeCells(header), rule, ...rows.map(writeCells)].join('\n');
};

const writeCodeBlock = (block: Element): string | null => {
	const code = block.firstElementChild;

	if (code?.tagName !== 'CODE' || block.childNodes.length !== 1) {
		return null;
	}

	const { textContent: text } = code;
	const language = /^language-(\S+)$/.exec(code.className)?.[1] ?? '';
	const longest = Math.max(2, ...(text.match(/^`{3,}/gm) ?? []).map(({ length }) => length));
	const fence = '`'.repeat(longest + 1);

	return `${fence}${language}\n${text}${fence}`;
};

const writeMarkdown = (block: Element, options: InlineOptions, isSecond: boolean): string | null => {
	const ownAttribute = block.tagName === 'OL' ? 'start' : '';

	if ([...block.attributes].some(({ name }) => name !== ownAttribute)) {
		return null;
	}

	const heading = /^H([1-6])$/.exec(block.tagName);

	if (heading) {
		return `${'#'.repeat(Number(heading[1]))} ${writeInline(block.childNodes, { ...options, isSingleLine: true })}`;
	}

	switch (block.tagName) {
		case 'P':
			return writeInline(block.childNodes, options);
		case 'BLOCKQUOTE':
			return prefixLines(writeBlocks(block.childNodes), '> ', '> ');
		case 'UL':
		case 'OL':
			return writeList(block, options, isSecond);
		case 'TABLE':
			return writeTable(block, options);
		case 'PRE':
			return writeCodeBlock(block);
		case 'HR':
			return '---';
		default:
			return null;
	}
};

/** Блок тегами. Пустая строка внутри закончила бы его раньше времени. */
const writeRaw = (block: Element): string => {
	const html = block.outerHTML
		.replace(/\n([ \t]*)(?=\n)/g, '&#10;$1')
		.replace(/><(?=\/?(?:thead|tbody|tfoot|table|colgroup)\b|(?:tr|caption)\b)/g, '>\n<');

	// незнакомый тег Markdown считает блоком, только когда он один на строке
	return block.matches('table, ul, ol, p, div, h1, h2, h3, h4, h5, h6, blockquote, pre, hr')
		? html
		: html.replace(/^(<(?:"[^"]*"|[^">])*>)/, '$1\n');
};

/** Глубже блоки пишутся тегами: каждый уровень перечитывает всё, что внутри, и сотни уровней повесили бы страницу. */
const maxDepth = 50;

const isTooDeep = (block: HTMLElement): boolean => {
	let depth = 0;

	for (let { parentElement } = block; parentElement; { parentElement } = parentElement) {
		depth += 1;
	}

	return depth > maxDepth;
};

/** Вложенный блок пишут заново на каждую попытку внешнего: без памяти работа удваивалась бы с каждым уровнем. */
const written = new WeakMap<HTMLElement, string>();

const writeBlock = (block: HTMLElement, isSecond = false): string => {
	const { outerHTML: html } = block;
	const known = written.get(block);

	if (known !== undefined) {
		return known;
	}

	for (const useTags of isTooDeep(block) ? [] : [false, true]) {
		const markdown = writeMarkdown(block, { useTags, isSingleLine: false }, isSecond);

		if (markdown !== null && isExact(markdown, html)) {
			written.set(block, markdown);

			return markdown;
		}
	}

	const raw = writeRaw(block);
	written.set(block, raw);

	return raw;
};

/** Блоки через пустую строку. */
export const writeBlocks = (nodes: Iterable<ChildNode>): string => {
	const parts: string[] = [];
	let lastTag = '';
	let isSecond = false;

	for (const node of nodes) {
		if (node instanceof HTMLElement) {
			isSecond = node.tagName === lastTag && !isSecond;
			lastTag = node.tagName;
			parts.push(writeBlock(node, isSecond));
		}
		else if (node instanceof Comment) {
			parts.push(`<!--${node.data}-->`);
		}
	}

	return parts.join('\n\n');
};
