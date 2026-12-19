import { createContext } from 'react';

/** Куда встаёт фокус, когда меню открылось. */
export const MenuFocus = {
	/** С клавиатуры: сразу на пункт. */
	First: 'first',
	Last: 'last',
	/** Мышью: на само меню, ни один пункт не выделен. */
	Menu: 'menu',
	/** Остаётся, где был. */
	None: 'none'
} as const;

export type MenuFocus = typeof MenuFocus[keyof typeof MenuFocus];

export interface OpenedSub {
	/** Пункт, чьё меню открыто. */
	id: string;
	focus: MenuFocus;
	/** Новое число открывает то же меню заново. */
	key: number;
}

interface MenuContextValue {
	/** Закрывает всё меню и возвращает фокус туда, где он был до него. */
	close: () => void;
	sub: OpenedSub | null;
	openSub: (id: string, focus: MenuFocus) => void;
	closeSub: () => void;
	/** Закрывает вложенное меню и возвращает фокус на его пункт. */
	leaveSub: (item: HTMLElement | null) => void;
	/** Мышь над пунктом: его вложенное меню откроется, а чужое закроется, но не сразу. */
	hover: (id: string | null) => void;
	/** Пункты стоят в полосе главного меню, а не в списке. */
	isBar?: boolean | undefined;
	/** Есть внутри главного меню: перейти к соседнему пункту полосы вместе с открытым меню. */
	moveBar?: ((step: 1 | -1) => void) | undefined;
}

export const MenuContext = createContext<MenuContextValue | null>(null);
