import { isBlock } from './is-block';
import { isElement } from './is-element';

/** Абзац, заголовок или div, в котором только строчное содержимое. Его можно делить и превращать в пункт списка. */
export function isLeafBlock(node: HTMLElement): boolean;
export function isLeafBlock(node: Node | null | undefined): node is HTMLElement;
export function isLeafBlock(node: Node | null | undefined): boolean {
	const isParagraph = isElement(node, 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DIV', 'PRE', 'ADDRESS', 'CENTER');

	return isParagraph && ![...node.children].some((child) => isBlock(child));
}
