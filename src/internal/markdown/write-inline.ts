import { escapeLineStart, escapeText } from './escape-text';

export interface InlineOptions {
	/** Оформление тегами: Markdown не видит звёздочек вплотную к кавычкам и знакам. */
	useTags: boolean;
	/** Всё в одну строку: заголовок, ячейка таблицы. */
	isSingleLine: boolean;
}

const marks: Partial<Record<string, string>> = { STRONG: '**', EM: '*', S: '~~' };

const writeCode = (text: string): string => {
	const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map(({ length }) => length));
	const fence = '`'.repeat(longest + 1);
	const isEdged = text.startsWith('`') || text.endsWith('`');

	return isEdged ? `${fence} ${text} ${fence}` : `${fence}${text}${fence}`;
};

const hasOnly = (element: Element, ...names: string[]): boolean => [...element.attributes].every(({ name }) => names.includes(name));

/** Адрес и подсказка в скобках. */
const writeTarget = (url: string, title: string | null): string => {
	const address = /[\s()<>]/.test(url) || url === '' ? `<${url.replace(/[<>\\]/g, '\\$&')}>` : url;

	return title ? `(${address} "${title.replace(/["\\]/g, '\\$&')}")` : `(${address})`;
};

const writeTag = (element: Element, content: string): string => {
	const [opening = '', closing] = (element.cloneNode(false) as Element).outerHTML.split(/(?=<\/[^>]*>$)/);

	return `${opening.replace(/\n/g, '&#10;')}${content}${closing ?? ''}`;
};

const writeNode = (node: ChildNode, options: InlineOptions): string => {
	if (node instanceof Text) {
		const text = escapeText(node.data);

		// восклицательный знак перед ссылкой сделал бы её картинкой
		return node.nextSibling?.nodeName === 'A' ? text.replace(/!$/, '\\!') : text;
	}

	if (node instanceof Comment) {
		return `<!--${node.data}-->`;
	}

	if (!(node instanceof Element)) {
		return '';
	}

	const content = [...node.childNodes].map((child) => writeNode(child, options)).join('');

	if (options.useTags && node.tagName !== 'IMG' && node.tagName !== 'A') {
		return writeTag(node, content);
	}

	// три звёздочки подряд читаются наоборот: курсив снаружи
	const isEdgeOfStrong = node.parentElement?.tagName === 'STRONG' && (!node.previousSibling || !node.nextSibling);
	const mark = node.tagName === 'EM' && isEdgeOfStrong ? '_' : marks[node.tagName];

	if (mark && hasOnly(node)) {
		return `${mark}${content}${mark}`;
	}

	if (node.tagName === 'BR' && hasOnly(node)) {
		return options.isSingleLine ? '<br>' : '\\\n';
	}

	if (node.tagName === 'CODE' && hasOnly(node) && node.children.length === 0) {
		return writeCode(node.textContent);
	}

	if (node.tagName === 'IMG' && hasOnly(node, 'src', 'alt', 'title')) {
		return `![${escapeText(node.getAttribute('alt') ?? '')}]${writeTarget(node.getAttribute('src') ?? '', node.getAttribute('title'))}`;
	}

	if (node.tagName === 'A' && hasOnly(node, 'href', 'title', 'target') && node.getAttribute('target') === '_blank') {
		const url = node.getAttribute('href') ?? '';

		return url === node.textContent && /^https?:\/\/[^\s<>]+$/.test(url) && !node.hasAttribute('title')
			? `<${url}>`
			: `[${content}]${writeTarget(url, node.getAttribute('title'))}`;
	}

	return writeTag(node, content);
};

/** Текст абзаца, заголовка, пункта или ячейки. Чего нет в Markdown, остаётся тегами. */
export const writeInline = (nodes: Iterable<ChildNode>, options: InlineOptions): string => {
	const text = [...nodes].map((node) => writeNode(node, options)).join('')
		// перенос в самом конце иначе стал бы обратной чертой
		.replace(/\\\n$/, '<br>');

	return options.isSingleLine ? text : text.split('\n').map(escapeLineStart).join('\n');
};
