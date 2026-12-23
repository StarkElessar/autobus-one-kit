const menuSelector = '[role="menu"], [role="menubar"]';

/** Меню или полоса, в которой стоит пункт. */
export const getMenu = (element: Element) => element.closest<HTMLElement>(menuSelector);

/** Пункты самого меню, без вложенных. */
export const getItems = (menu: Element) => [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
	.filter((item) => getMenu(item) === menu);

/**
 * Мышь ходит по главному меню, а фокус стоит на странице, например в поле. Тогда подсветка идёт от мыши,
 * а фокус остаётся, где был. То же с меню, которое открыли пальцем и попросили фокус не забирать.
 */
export const isPassive = (element: Element) => {
	const frame = element.closest('[role="menubar"], [data-keeps-focus]');

	return frame?.contains(document.activeElement) === false;
};
