import type { builtInMessages } from './built-in-messages';
import type { KitMessageKey, KitMessages } from './kit-messages';
import { mergeMessages } from './merge-messages';

/** Имена подстановок в тексте: для `'{selected} из {total}'` это `'selected' | 'total'`. */
type Placeholder<Text extends string> = Text extends `${string}{${infer Name}}${infer Rest}`
	? Name | Placeholder<Rest>
	: never;

type PlaceholderOf<K extends KitMessageKey> = Placeholder<typeof builtInMessages[K]['ru']>;

/** Возвращает текст по ключу. Значения обязательны, если в тексте есть подстановки, и запрещены, если их нет. */
export type Translate = <K extends KitMessageKey>(
	key: K,
	...args: [PlaceholderOf<K>] extends [never] ? [] : [values: Record<PlaceholderOf<K>, string | number>]
) => string;

/** Без проверки язык `constructor` или подстановка `{toString}` достали бы встроенные свойства объекта. */
function ownValue<T>(record: Readonly<Record<string, T>>, name: string) {
	return Object.prototype.hasOwnProperty.call(record, name) ? record[name] : undefined;
}

/** Словари накладываются по порядку, последний важнее. */
export function createTranslate(locale = 'ru', layers: readonly KitMessages[] = []): Translate {
	const messages = mergeMessages(layers);
	// en-US, затем en, затем русский
	const languages = [locale, locale.replace(/-.*/, ''), 'ru'];

	return (key: KitMessageKey, values: Readonly<Record<string, string | number>> = {}) => {
		const text = languages.map((language) => ownValue(messages[key], language)).find(Boolean);

		return (text ?? '').replace(/\{(\w+)\}/g, (placeholder, name: string) => String(ownValue(values, name) ?? placeholder));
	};
}
