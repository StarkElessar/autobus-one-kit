/** Меняет имя атрибута, порядок атрибутов прежний. */
export const renameAttribute = (element: Element, from: string, to: string): void => {
	for (const { name, value } of [...element.attributes]) {
		element.removeAttribute(name);
		element.setAttribute(name === from ? to : name, value);
	}
};
