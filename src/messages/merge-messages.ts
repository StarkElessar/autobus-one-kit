import { builtInMessages } from './built-in-messages';
import { type KitMessageKey, kitMessageKeys, type KitMessages } from './kit-messages';

type Texts = Readonly<Record<string, string>>;

/** Незаполненный перевод не должен оставить пустое место. */
const getFilled = (texts: Texts = {}): Texts => Object.fromEntries(Object.entries(texts).filter(([, text]) => text));

/**
 * Накладывает словари на встроенный, каждый следующий важнее.
 * Словарь сменил русский текст: прежние переводы ключа уже не про то, поэтому остаются только его собственные.
 */
export function mergeMessages(layers: readonly KitMessages[]): Readonly<Record<KitMessageKey, Texts>> {
	const merge = (key: KitMessageKey) => layers.reduce<Texts>(
		(known, layer) => {
			const added = getFilled(layer[key]);
			const isRewritten = added['ru'] !== undefined && added['ru'] !== known['ru'];

			return isRewritten ? added : { ...known, ...added };
		},
		builtInMessages[key]
	);

	return Object.fromEntries(kitMessageKeys.map((key) => [key, merge(key)])) as Record<KitMessageKey, Texts>;
}
