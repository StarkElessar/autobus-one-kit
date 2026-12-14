import { createContext, useContext } from 'react';

import { createTranslate, type Translate } from '#messages/create-translate';

/** Тег подписей. Общие стили страницы на `label` кита не касаются, пока его не выбрали. */
export type LabelTag = 'span' | 'div' | 'label';

export interface KitContextValue {
	translate: Translate;
	labelTag: LabelTag;
}

export const defaultLabelTag: LabelTag = 'span';

/** Настройки кита. Значение по умолчанию работает без `KitProvider`. */
export const KitContext = createContext<KitContextValue>({ translate: createTranslate(), labelTag: defaultLabelTag });

export function useTranslate() {
	return useContext(KitContext).translate;
}

export function useLabelTag() {
	return useContext(KitContext).labelTag;
}
