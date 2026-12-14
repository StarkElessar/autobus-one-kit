import { type ReactNode, useMemo } from 'react';

import { defaultLabelTag, KitContext, type LabelTag } from '#internal/kit-context';
import { createTranslate } from '#messages/create-translate';
import type { KitMessages } from '#messages/kit-messages';

export interface KitProviderProps {
	/** Язык приложения: `en`, `en-US`. По умолчанию `ru`. */
	locale?: string | undefined;
	/** Переводы и замены русских текстов. Объект держать вне рендера: новый словарь перерисует все компоненты кита. */
	messages?: KitMessages | undefined;
	/**
	 * Тег подписей у полей, флажков и радио. Вид и поведение от него не зависят.
	 * @default 'span'
	 */
	labelTag?: LabelTag | undefined;
	children: ReactNode;
}

export function KitProvider({
	locale,
	messages,
	labelTag = defaultLabelTag,
	children
}: KitProviderProps) {
	const translate = useMemo(() => createTranslate(locale, messages), [locale, messages]);
	const context = useMemo(() => ({ translate, labelTag }), [translate, labelTag]);

	return <KitContext value={context}>{children}</KitContext>;
}
