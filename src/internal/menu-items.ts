const menuSelector = '[role="menu"], [role="menubar"]';

/** Меню или полоса, в которой стоит пункт. */
export const getMenu = (element: Element) => element.closest<HTMLElement>(menuSelector);

/** Пункты самого меню, без вложенных. */
export const getItems = (menu: Element) => [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
	.filter((item) => getMenu(item) === menu);

/**
 * Мышь ходит по главному меню, а фокус стоит на странице, например в поле. Тогда подсветка идёт от мыши,
 * а фокус остаётся, где был.
 */
export const isPassive = (element: Element) => {
	const bar = element.closest('[role="menubar"]');

	return bar !== null && !bar.contains(document.activeElement);
};
