import { ru } from './ru';

export type KitMessageKey = keyof typeof ru;

/** Все ключи словаря: по ним приложение может проверить, что перевело каждый текст. */
export const kitMessageKeys = Object.keys(ru) as readonly KitMessageKey[];

/** Словарь приложения: ключ текста, внутри него языки. */
export type KitMessages = {
	[K in KitMessageKey]?: Readonly<Record<string, string>>;
};
