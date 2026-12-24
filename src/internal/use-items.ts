import { type ReactNode, useMemo, useState } from 'react';

import { gatherGroups, type ListEntry, type ListId } from './list';

/** Ключ, который хранится в самом пункте. Если его там нет, тип ключа задаёт `getId`. */
export type IdOf<T> = [T] extends [{ id: infer Id extends ListId }] ? Id : ListId;

// скобки вокруг T: пункты бывают разного вида, и поле должно быть у каждого
type IdGetter<T, Id> = {
	/**
	 * Ключ пункта. Не повторяется во всём списке. Если у пункта есть `id`, а ключ другой, подпишите тип аргумента:
	 * `(item: City) => item.code`, иначе тип ключа возьмётся из `id`.
	 */
	getId?: ((item: T) => Id) | undefined;
} & ([T] extends [{ id: ListId }] ? unknown : { getId: (item: T) => Id });

type TextGetter<T> = {
	/** Название пункта: его видно в поле, по нему идёт поиск. */
	getText?: ((item: T) => string) | undefined;
} & ([T] extends [{ text: string }] ? unknown : { getText: (item: T) => string });

/** Откуда список берёт пункты. Для нескольких тысяч пунктов сам массив и функции лучше держать стабильными. */
export type ItemSource<T, Id extends ListId> = IdGetter<T, Id> & TextGetter<T> & {
	/** Пункты вида `{ id, text }`. Для других понадобятся `getId` и `getText`. */
	items: readonly T[];
	/** Название группы. Порядок групп как в данных. */
	groupBy?: ((item: T) => string) | undefined;
	isItemDisabled?: ((item: T) => boolean) | undefined;
	/** Свой вид пункта в списке. */
	renderItem?: ((item: T) => ReactNode) | undefined;
	/** Свой вид заголовка группы. */
	renderGroup?: ((group: string) => ReactNode) | undefined;
	/** Пункты загружаются: вместо прежних видно «Загрузка…». */
	loading?: boolean | undefined;
};

export interface ItemGetters<T> {
	items: readonly T[];
	getId: ((item: T) => ListId) | undefined;
	getText: ((item: T) => string) | undefined;
	groupBy: ((item: T) => string) | undefined;
	isItemDisabled: ((item: T) => boolean) | undefined;
	loading: boolean;
}

const none: never[] = [];

/** Пункты страницы в общем виде и названия выбранных. */
export function useItems<T>(
	{ items, getId, getText, groupBy, isItemDisabled, loading }: ItemGetters<T>,
	/** Выбранные ключи. */
	ids: readonly ListId[],
	/** Выбранные пункты от страницы, если среди `items` их может не быть. */
	selectedItems: readonly T[] = none
) {
	const { entries, byId, toEntry } = useMemo(
		() => {
			const toEntry = (item: T): ListEntry<T> => ({
				id: getId ? getId(item) : (item as { id: ListId }).id,
				text: getText ? getText(item) : (item as { text: string }).text,
				item,
				group: groupBy?.(item),
				disabled: isItemDisabled?.(item)
			});
			const entries = gatherGroups(items.map(toEntry));

			return { entries, byId: new Map(entries.map((entry) => [entry.id, entry])), toEntry };
		},
		[items, getId, getText, groupBy, isItemDisabled]
	);

	const given = useMemo(() => new Map(selectedItems.map(toEntry).map((entry) => [entry.id, entry])), [selectedItems, toEntry]);

	/** Что поле уже показывало: в следующих данных страницы этих пунктов может не быть. */
	const [known, setKnown] = useState<ReadonlyMap<ListId, ListEntry<T>>>(new Map());
	const fresh = ids.flatMap((id) => byId.get(id) ?? given.get(id) ?? []);

	const isSame = (entry: ListEntry<T>) => {
		const last = known.get(entry.id);

		return last?.item === entry.item && last.text === entry.text && last.disabled === entry.disabled;
	};

	if (!fresh.every(isSame)) {
		setKnown(new Map([...known, ...fresh.map((entry) => [entry.id, entry] as const)]));
	}

	/** Пункт с этим ключом, даже если сейчас его среди `items` нет. */
	const find = (id: ListId): ListEntry<T> | undefined => byId.get(id) ?? known.get(id);

	return {
		entries,
		find,
		/** Название хотя бы одного из этих пунктов ещё загружается. */
		isNameLoading: (ids: readonly ListId[]) => loading && !ids.every(find),
		/** Выбрали пункт. Страница может тут же сменить `items`, раньше, чем вернёт новое значение. */
		remember: (entry: ListEntry<T>) => {
			setKnown(new Map(known).set(entry.id, entry));
		}
	};
}
