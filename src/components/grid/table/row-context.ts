import { createContext } from 'react';

import type { RowAttributes } from './feature';

/** Атрибуты строки, в которой лежит ячейка: например, отмечена ли она. */
export const RowContext = createContext<RowAttributes>({});
