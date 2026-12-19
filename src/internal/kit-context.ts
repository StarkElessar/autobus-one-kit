import { createContext, useContext } from 'react';

import { createTranslate, type Translate } from '#messages/create-translate';

import { defaultNumberFormat, type NumberFormat } from './number/number';

/** Тег подписей. Общие стили страницы на `label` кита не касаются, пока его не выбрали. */
export type LabelTag = 'span' | 'div' | 'label';

export interface KitContextValue {
	translate: Translate;
	labelTag: LabelTag;
	numberFormat: NumberFormat;
}

export const defaultLabelTag: LabelTag = 'span';

/** Настройки кита. Значение по умолчанию работает без `KitProvider`. */
export const KitContext = createContext<KitContextValue>({
	translate: createTranslate(),
	labelTag: defaultLabelTag,
	numberFormat: defaultNumberFormat
});

export function useTranslate() {
	return useContext(KitContext).translate;
}

export function useLabelTag() {
	return useContext(KitContext).labelTag;
}

export function useNumberFormat() {
	return useContext(KitContext).numberFormat;
}
