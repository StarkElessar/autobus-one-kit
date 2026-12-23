/** Дерево из HTML в отдельном документе: картинки не загружаются, скрипты не выполняются. */
export const readTree = (html: string): HTMLElement => {
	const root = document.implementation.createHTMLDocument('').createElement('div');
	root.innerHTML = html;

	return root;
};
