import { useEffect, useState, useSyncExternalStore } from 'react';

interface QueueItem {
	/** Показать некому: `KitProvider` на странице нет (`error`) или он исчез (`null`). */
	drop: (error: Error | null) => void;
}

interface QueueSnapshot<T> {
	items: readonly T[];
	/** Кто рисует: первый `KitProvider` на странице, даже если их несколько. */
	owner: object | null;
}

export interface Queue<T> {
	add: (item: T) => void;
	remove: (item: T) => void;
	/** Возвращает функцию, которая отменяет подключение. */
	connect: (owner: object) => () => void;
	subscribe: (listener: () => void) => () => void;
	getSnapshot: () => QueueSnapshot<T>;
}

/** То, что показывают функцией, а рисует `KitProvider`: сообщения и уведомления. */
export const createQueue = <T extends QueueItem>(): Queue<T> => {
	let owners: readonly object[] = [];
	let snapshot: QueueSnapshot<T> = { items: [], owner: null };

	const listeners = new Set<() => void>();

	const update = (items: readonly T[]) => {
		snapshot = { items, owner: owners[0] ?? null };

		for (const listener of listeners) {
			listener();
		}
	};

	const remove = (item: T) => {
		update(snapshot.items.filter((other) => other !== item));
	};

	/** Не сразу: эффекты страницы срабатывают раньше, чем подключится `KitProvider`, а StrictMode подключает его дважды. */
	const dropLater = (items: () => readonly T[], error: Error | null) => {
		setTimeout(() => {
			if (owners.length === 0) {
				for (const item of items()) {
					remove(item);
					item.drop(error);
				}
			}
		});
	};

	return {
		add: (item) => {
			update([...snapshot.items, item]);

			if (owners.length === 0) {
				dropLater(
					() => snapshot.items.filter((other) => other === item),
					new Error('Показать нечем: на странице нет KitProvider')
				);
			}
		},
		remove,
		connect: (owner) => {
			owners = [...owners, owner];
			update(snapshot.items);

			return () => {
				owners = owners.filter((other) => other !== owner);
				update(snapshot.items);
				dropLater(() => snapshot.items, null);
			};
		},
		subscribe: (listener) => {
			listeners.add(listener);

			return () => {
				listeners.delete(listener);
			};
		},
		getSnapshot: () => snapshot
	};
};

/** Подключает компонент к очереди. Если рисует не он, вернёт пустой список. */
export function useQueue<T>({ connect, subscribe, getSnapshot }: Queue<T>): readonly T[] {
	const [owner] = useState(() => ({}));
	const { items, owner: current } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

	useEffect(() => connect(owner), [connect, owner]);

	return current === owner ? items : [];
}

const ids = new WeakMap<object, number>();

let lastId = 0;

/** Ключ для React: у каждого сообщения и уведомления свой, даже если текст одинаковый. */
export const getItemId = (item: object): number => {
	const id = ids.get(item) ?? ++lastId;

	ids.set(item, id);

	return id;
};
