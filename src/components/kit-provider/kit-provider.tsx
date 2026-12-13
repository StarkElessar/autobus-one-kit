import { type ReactNode, useMemo } from 'react';

import { KitContext } from '#internal/use-translate';
import { createTranslate } from '#messages/create-translate';
import type { KitMessages } from '#messages/kit-messages';

export interface KitProviderProps {
	/** Язык приложения: `en`, `en-US`. По умолчанию `ru`. */
	locale?: string | undefined;
	/** Переводы и замены русских текстов. Объект держать вне рендера: новый словарь перерисует все компоненты кита. */
	messages?: KitMessages | undefined;
	children: ReactNode;
}

export function KitProvider({
	locale,
	messages,
	children
}: KitProviderProps) {
	const translate = useMemo(() => createTranslate(locale, messages), [locale, messages]);

	return <KitContext value={translate}>{children}</KitContext>;
}
