import type { KitMessageKey, KitMessages } from './kit-messages';
import { ru } from './ru';

/** Имена подстановок в тексте: для `'{selected} из {total}'` это `'selected' | 'total'`. */
type Placeholder<Text extends string> = Text extends `${string}{${infer Name}}${infer Rest}`
	? Name | Placeholder<Rest>
	: never;

type PlaceholderOf<K extends KitMessageKey> = Placeholder<typeof ru[K]>;

/** Возвращает текст по ключу. Значения обязательны, если в тексте есть подстановки, и запрещены, если их нет. */
export type Translate = <K extends KitMessageKey>(
	key: K,
	...args: [PlaceholderOf<K>] extends [never] ? [] : [values: Record<PlaceholderOf<K>, string | number>]
) => string;

/** Без проверки язык `constructor` или подстановка `{toString}` достали бы встроенные свойства объекта. */
function ownValue<T>(record: Readonly<Record<string, T>> | undefined, name: string) {
	return record && Object.prototype.hasOwnProperty.call(record, name) ? record[name] : undefined;
}

export function createTranslate(locale = 'ru', messages: KitMessages = {}): Translate {
	// en-US, затем en, затем русский из словаря
	const languages = [locale, locale.replace(/-.*/, ''), 'ru'];

	return (key: KitMessageKey, values: Readonly<Record<string, string | number>> = {}) => {
		const translations = languages.map((language) => ownValue(messages[key], language));
		// find(Boolean) пропускает и пустую строку: незаполненный перевод не должен оставить пустое место
		const text = translations.find(Boolean) ?? ru[key];

		return text.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(ownValue(values, name) ?? placeholder));
	};
}
