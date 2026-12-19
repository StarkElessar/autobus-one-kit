import { createContext } from 'react';

export interface OpenedSub {
	/** Пункт, чьё меню открыто. */
	id: string;
	/** Открыли с клавиатуры: сразу выделить первый пункт. */
	focusFirst: boolean;
	/** Новое число открывает то же меню заново. */
	key: number;
}

interface MenuContextValue {
	/** Закрывает всё меню и возвращает фокус туда, где он был до него. */
	close: () => void;
	sub: OpenedSub | null;
	openSub: (id: string, focusFirst: boolean) => void;
	closeSub: () => void;
	/** Мышь над пунктом: его вложенное меню откроется, а чужое закроется, но не сразу. */
	hover: (id: string | null) => void;
}

export const MenuContext = createContext<MenuContextValue | null>(null);
