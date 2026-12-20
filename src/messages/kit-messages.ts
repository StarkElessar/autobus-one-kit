import { builtInMessages } from './built-in-messages';

export type KitMessageKey = keyof typeof builtInMessages;

/** Все ключи словаря: по ним приложение может проверить, что перевело каждый текст. */
export const kitMessageKeys = Object.keys(builtInMessages) as readonly KitMessageKey[];

/** Словарь приложения: ключ текста, внутри него языки. */
export type KitMessages = {
	[K in KitMessageKey]?: Readonly<Record<string, string>>;
};
