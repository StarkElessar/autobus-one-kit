import { createContext, useContext } from 'react';

import { createTranslate, type Translate } from '#messages/create-translate';

import { defaultNumberFormat, type NumberFormat } from './number/number';

/** Тег подписей. Общие стили страницы на `label` кита не касаются, пока его не выбрали. */
export type LabelTag = 'span' | 'div' | 'label';

export interface KitContextValue {
	locale: string;
	translate: Translate;
	labelTag: LabelTag;
	numberFormat: NumberFormat;
	isNonWorkingDay: (date: Date) => boolean;
}

export const defaultLabelTag: LabelTag = 'span';

/** Настройки без `KitProvider`. */
export const defaultKitContext: KitContextValue = {
	locale: 'ru',
	translate: createTranslate(),
	labelTag: defaultLabelTag,
	numberFormat: defaultNumberFormat,
	isNonWorkingDay: () => false
};

export const KitContext = createContext(defaultKitContext);

export function useTranslate() {
	return useContext(KitContext).translate;
}

/** Язык приложения: на нём названия, которые даёт браузер. */
export function useLocale() {
	return useContext(KitContext).locale;
}

export function useLabelTag() {
	return useContext(KitContext).labelTag;
}

export function useNumberFormat() {
	return useContext(KitContext).numberFormat;
}

export function useNonWorkingDays() {
	return useContext(KitContext).isNonWorkingDay;
}
