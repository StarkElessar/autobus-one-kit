import { createContext, useContext } from 'react';

import { createTranslate } from '#messages/create-translate';

/** Функция перевода. Значение по умолчанию работает без `KitProvider`: встроенные русские тексты. */
export const KitContext = createContext(createTranslate());

export function useTranslate() {
	return useContext(KitContext);
}
