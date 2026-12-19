import { createContext } from 'react';

/** Сколько раз прятали панели, внутри которых лежит компонент. Число выросло: то, что было открыто, пора закрыть. */
export const HiddenContext = createContext(0);
