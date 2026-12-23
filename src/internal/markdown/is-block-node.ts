const blockSelector = [
	'address', 'article', 'aside', 'blockquote', 'center', 'details', 'dialog', 'dd', 'div', 'dl', 'dt', 'fieldset', 'figcaption',
	'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'menu', 'nav', 'ol', 'p', 'pre',
	'section', 'summary', 'table', 'caption', 'colgroup', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'ul'
].join(', ');

/** Стоит отдельно от текста вокруг: блок или обёртка, внутри которой есть блок. */
export const isBlockNode = (node: Node | null): node is HTMLElement => (
	node instanceof HTMLElement && (node.matches(blockSelector) || node.querySelector(blockSelector) !== null)
);
