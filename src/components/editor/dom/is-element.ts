/** Элемент с одним из тегов, имена заглавными. У того, кто и так элемент, проверка тип не сужает. */
export function isElement(node: HTMLElement, ...tags: string[]): boolean;
export function isElement(node: Node | null | undefined, ...tags: string[]): node is HTMLElement;
export function isElement(node: Node | null | undefined, ...tags: string[]): boolean {
	return node instanceof HTMLElement && tags.includes(node.tagName);
}
