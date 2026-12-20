import { type ReactNode, useContext, useMemo } from 'react';

import { MessageOutlet, ToastOutlet } from '#internal';
import { defaultKitContext, defaultLabelTag, KitContext, type LabelTag } from '#internal/kit-context';
import { defaultNumberFormat, type NumberFormat } from '#internal/number/number';
import { useSameList } from '#internal/use-same-list';
import { createTranslate } from '#messages/create-translate';
import type { KitMessages } from '#messages/kit-messages';

export interface KitProviderProps {
	/** Язык приложения: `en`, `en-US`. В ките есть `ru` и `en`, остальные в `messages`. По умолчанию `ru`. */
	locale?: string | undefined;
	/**
	 * Переводы и замены встроенных текстов. Несколько словарей накладываются по порядку: `[общий, словарьСайта]`, последний важнее.
	 * Сами словари держать вне рендера: новый словарь перерисует все компоненты кита.
	 */
	messages?: KitMessages | readonly KitMessages[] | undefined;
	/**
	 * Тег подписей у полей, флажков и радио. Вид и поведение от него не зависят.
	 * @default 'span'
	 */
	labelTag?: LabelTag | undefined;
	/** Знаки тысяч и дробной части. От языка не зависят, по умолчанию `1 234,50`. */
	numberFormat?: NumberFormat | undefined;
	/** Выходные и праздники, они красные во всех календарях. Функцию держать вне рендера: новая перерисует все компоненты кита. */
	isNonWorkingDay?: ((date: Date) => boolean) | undefined;
	children: ReactNode;
}

export function KitProvider({
	locale = 'ru',
	messages,
	labelTag = defaultLabelTag,
	numberFormat: { group, decimal } = defaultNumberFormat,
	isNonWorkingDay = defaultKitContext.isNonWorkingDay,
	children
}: KitProviderProps) {
	const layers = useSameList([messages ?? []].flat());
	const translate = useMemo(() => createTranslate(locale, layers), [locale, layers]);
	const context = useMemo(
		() => ({ locale, translate, labelTag, numberFormat: { group, decimal }, isNonWorkingDay }),
		[locale, translate, labelTag, group, decimal, isNonWorkingDay]
	);

	// сообщения и уведомления рисует внешний: его настройки относятся ко всему приложению
	const isNested = useContext(KitContext) !== defaultKitContext;

	return (
		<KitContext value={context}>
			{children}
			{!isNested && (
				<>
					<MessageOutlet/>
					<ToastOutlet/>
				</>
			)}
		</KitContext>
	);
}
