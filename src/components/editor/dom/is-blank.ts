import { hasContent } from './has-content';

/** Пустая строка: в блоке нет ничего, кроме одного переноса, который держит его открытым. */
export const isBlank = (block: HTMLElement): boolean => (
	/^[\s\uFEFF]*$/.test(block.textContent)
	&& block.querySelectorAll('br').length <= 1
	&& ![...block.querySelectorAll('*')].some((child) => !child.matches('br, :has(br)') && hasContent(child))
);
