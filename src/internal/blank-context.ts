import { createContext } from 'react';

/** Поле стёрли, хотя значения и так не было: стоял неверный текст. Значение не изменилось, но `Period` заполняет такое поле от второго. */
export const BlankContext = createContext<(() => void) | null>(null);
