import type { TreeRowInfo } from './tree-row-info';

/** Ключ пункта: его хранит и отправляет страница. */
export type ListId = string | number;

/** Пункт списка в общем виде. Откуда взять ключ и название, знает поле, списку это не нужно. */
export interface ListEntry<T = unknown> {
	/** Не повторяется во всём списке, в том числе в разных группах. */
	id: ListId;
	text: string;
	/** Пункт страницы. У «Все» его нет. */
	item: T | null;
	group?: string | undefined;
	disabled?: boolean | undefined;
	/** Узел дерева: уровень, раскрытие и место среди соседей. */
	tree?: TreeRowInfo | undefined;
}

/** Без регистра и диакритики: «ёлка» находится по «елка», «Åland» по «aland». */
export const simplifyText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Пункты, в названии которых есть этот текст. Порядок прежний. */
export const findEntries = <T>(entries: ListEntry<T>[], query: string): ListEntry<T>[] => {
	const text = simplifyText(query);

	return text ? entries.filter((entry) => simplifyText(entry.text).includes(text)) : entries;
};

/** Собирает группы вместе. Порядок групп и пунктов внутри них как в данных. */
export const gatherGroups = <T>(entries: ListEntry<T>[]): ListEntry<T>[] => {
	if (entries.every(({ group }) => group === undefined)) {
		return entries;
	}

	const groups = new Map<string | undefined, ListEntry<T>[]>();

	for (const entry of entries) {
		const group = groups.get(entry.group);

		if (group) {
			group.push(entry);
		}
		else {
			groups.set(entry.group, [entry]);
		}
	}

	return [...groups.values()].flat();
};

/** Строка списка: заголовок группы или пункт. */
export type ListRow<T> = { group: string } | { entry: ListEntry<T>; index: number };

/** Строки списка и место каждого пункта среди них. */
export const toRows = <T>(entries: ListEntry<T>[]): { rows: ListRow<T>[]; rowOf: number[] } => {
	const rows: ListRow<T>[] = [];
	const rowOf: number[] = [];

	entries.forEach((entry, index) => {
		if (entry.group !== undefined && entry.group !== entries[index - 1]?.group) {
			rows.push({ group: entry.group });
		}

		rowOf.push(rows.length);
		rows.push({ entry, index });
	});

	return { rows, rowOf };
};

/** Ближайший доступный пункт от `from` в сторону `step`, сам `from` тоже подходит. Не нашлось: -1. */
const findEnabled = (entries: ListEntry[], from: number, step: 1 | -1): number => {
	for (let index = from; index >= 0 && index < entries.length; index += step) {
		if (!entries[index]?.disabled) {
			return index;
		}
	}

	return -1;
};

/** Куда клавиша переводит отметку. -1: идти некуда. */
export const moveActive = (entries: ListEntry[], active: number, key: string, pageSize: number): number => {
	const last = entries.length - 1;
	const toEdge = (target: number, step: 1 | -1) => {
		const ahead = findEnabled(entries, target, step);

		// за краем страницы все недоступны: берём последний доступный по пути к нему
		return ahead === -1 ? findEnabled(entries, target, step === 1 ? -1 : 1) : ahead;
	};

	switch (key) {
		case 'ArrowDown':
			return findEnabled(entries, active + 1, 1);
		case 'ArrowUp':
			return active === -1 ? findEnabled(entries, last, -1) : findEnabled(entries, active - 1, -1);
		case 'PageDown':
			return toEdge(Math.min(last, Math.max(0, active) + pageSize), 1);
		case 'PageUp':
			return toEdge(Math.max(0, active - pageSize), -1);
		case 'Home':
			return findEnabled(entries, 0, 1);
		case 'End':
			return findEnabled(entries, last, -1);
		default:
			return -1;
	}
};
