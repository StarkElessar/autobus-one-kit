import { expect, test, vi } from 'vitest';

import { CellEditStore, getChangedColumns, type RowChange } from './cell-edit-store';

interface Row {
	id: number;
	name: string;
	city: string;
	date: Date;
}

interface Deferred {
	promise: Promise<void>;
	resolve: () => void;
	reject: (error: Error) => void;
}

interface Call {
	changes: ReadonlyArray<RowChange<Row>>;
	deferred: Deferred;
}

const deferred = (): Deferred => {
	const result: Deferred = {
		promise: Promise.resolve(),
		resolve: () => undefined,
		reject: () => undefined
	};

	result.promise = new Promise<void>((resolve, reject) => {
		result.resolve = resolve;
		result.reject = reject;
	});

	return result;
};

const settle = () => new Promise<void>((resolve) => {
	setTimeout(resolve, 0);
});

const getRowKey = ({ id }: Row) => id;

const createStore = (rows: readonly Row[], manual = false) => {
	const calls: Call[] = [];
	const onSave = (changes: ReadonlyArray<RowChange<Row>>) => {
		const next = deferred();

		calls.push({ changes, deferred: next });

		return next.promise;
	};
	const store = new CellEditStore<Row>({ rows, getRowKey, onSave, manual });

	return { store, calls, onSave };
};

const activeOf = (store: CellEditStore<Row>) => {
	const { active } = store.getState();

	if (!active) {
		throw new Error('Ячейка не открыта');
	}

	return active;
};

const first: Row = { id: 1, name: 'Анна', city: 'Минск', date: new Date(2026, 0, 1, 10) };
const second: Row = { id: 2, name: 'Борис', city: 'Казань', date: new Date(2026, 0, 2, 12) };

test('GE-5: сохраняется только изменённое поле, остальные поля строки прежние', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Анна новая' });
	store.leave();
	await settle();

	expect(calls).toHaveLength(1);
	expect(calls[0]?.changes).toEqual([
		{ key: 1, row: { ...first, name: 'Анна новая' }, patch: { name: 'Анна новая' }, isNew: false }
	]);

	calls[0]?.deferred.resolve();
	await settle();
	expect(store.getState().edits.size).toBe(0);
});

test('GE-5: вернули прежнее значение, onSave не вызван', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Временное' });
	store.change(activeOf(store), { name: first.name });
	store.leave();
	await settle();

	expect(calls).toHaveLength(0);
	expect(store.getState().edits.size).toBe(0);
});

test('GE-5: даты с одним временем равны, изменения нет', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'date');
	store.change(activeOf(store), { date: new Date(2026, 0, 1, 10) });
	store.leave();
	await settle();

	expect(calls).toHaveLength(0);
	expect(store.getState().edits.size).toBe(0);
});

test('GE-7: правка во время запроса уходит вторым запросом только после ответа на первый', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Первое' });
	store.leave();
	await settle();
	expect(calls).toHaveLength(1);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Второе' });
	store.leave();
	await settle();
	expect(calls).toHaveLength(1);

	calls[0]?.deferred.resolve();
	await settle();

	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes).toEqual([
		{ key: 1, row: { ...first, name: 'Второе' }, patch: { name: 'Второе' }, isNew: false }
	]);

	calls[1]?.deferred.resolve();
	await settle();
	expect(store.getState().edits.size).toBe(0);
});

test('GE-8: ошибка оставляет patch, хранит текст, следующее leave повторяет запрос', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Ошибочное' });
	store.leave();
	await settle();
	expect(calls).toHaveLength(1);

	calls[0]?.deferred.reject(new Error('Сервер недоступен'));
	await settle();

	const failed = store.getState().edits.get(1);

	expect(failed?.patch).toEqual({ name: 'Ошибочное' });
	expect(failed?.error).toBe('Сервер недоступен');
	expect(failed?.isSaving).toBe(false);

	store.open(first, 'name');
	store.leave();
	await settle();

	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes[0]?.patch).toEqual({ name: 'Ошибочное' });
	expect(calls[1]?.changes[0]?.row.name).toBe('Ошибочное');

	calls[1]?.deferred.resolve();
	await settle();
	expect(store.getState().edits.size).toBe(0);
});

test('GE-5: change от закрытой ячейки не действует', () => {
	const { store } = createStore([first]);

	store.open(first, 'name');
	const active = activeOf(store);

	store.cancel();
	store.change(active, { name: 'Поздно' });

	expect(store.getState().active).toBeNull();
	expect(store.getState().edits.size).toBe(0);
});

test('GE-5: cancel возвращает изменения, которые были до открытия ячейки', () => {
	const { store, calls } = createStore([first], true);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Первое' });
	store.open(first, 'city');
	store.change(activeOf(store), { city: 'Тула' });
	expect(store.getState().edits.get(1)?.patch).toEqual({ name: 'Первое', city: 'Тула' });

	store.cancel();

	expect(store.getState().active).toBeNull();
	const edit = store.getState().edits.get(1);

	expect(edit?.patch).toEqual({ name: 'Первое' });
	expect(edit?.columns).toEqual(new Map([['name', ['name']]]));
	expect(edit && getChangedColumns(edit)).toEqual(['name']);
	expect(calls).toHaveLength(0);
});

test('GE-11: manual копит изменения и отдаёт их одним вызовом', async () => {
	const { store, calls } = createStore([first, second], true);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Первое' });
	store.open(second, 'name');
	store.change(activeOf(store), { name: 'Второе' });
	await settle();
	expect(calls).toHaveLength(0);

	const flushing = store.flush();

	await settle();
	expect(calls).toHaveLength(1);
	expect(calls[0]?.changes.map(({ key }) => key)).toEqual([1, 2]);
	expect(calls[0]?.changes.map(({ patch }) => patch)).toEqual([{ name: 'Первое' }, { name: 'Второе' }]);

	calls[0]?.deferred.resolve();
	await expect(flushing).resolves.toBe(true);
	expect(store.getState().edits.size).toBe(0);
});

test('GE-10: flush возвращает false при ошибке и оставляет изменения', async () => {
	const { store, calls } = createStore([first], true);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Несохранённое' });

	const flushing = store.flush();

	await settle();
	expect(calls).toHaveLength(1);
	calls[0]?.deferred.reject(new Error('Нет связи'));

	await expect(flushing).resolves.toBe(false);
	expect(store.getState().edits.get(1)?.patch).toEqual({ name: 'Несохранённое' });
	expect(store.getState().edits.get(1)?.error).toBe('Нет связи');
});

test('GE-10: flush возвращает true, когда во время запроса правили ещё', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Первое' });
	const flushing = store.flush();

	await settle();
	expect(calls).toHaveLength(1);

	store.open(first, 'city');
	store.change(activeOf(store), { city: 'Тула' });
	store.leave();
	await settle();
	expect(calls).toHaveLength(1);

	calls[0]?.deferred.resolve();
	await settle();

	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes[0]?.patch).toEqual({ city: 'Тула' });

	calls[1]?.deferred.resolve();
	await expect(flushing).resolves.toBe(true);
	expect(store.getState().edits.size).toBe(0);
});

test('GE-12: новая строка при leave не сохраняется, leaveNewRows сохраняет, после ошибки без исправления не повторяет', async () => {
	const { store, calls } = createStore([first]);
	const fresh: Row = { id: 3, name: 'Новая', city: 'Тула', date: new Date(2026, 0, 3, 15) };

	store.add(fresh);
	store.open(fresh, 'name');
	store.change(activeOf(store), { name: 'Новая строка' });
	store.leave();
	await settle();

	expect(calls).toHaveLength(0);
	expect(store.getState().edits.get(3)?.isNew).toBe(true);

	store.leaveNewRows();
	await settle();

	expect(calls).toHaveLength(1);
	expect(calls[0]?.changes[0]?.isNew).toBe(true);
	expect(calls[0]?.changes[0]?.key).toBe(3);
	expect(calls[0]?.changes[0]?.patch).toMatchObject({ id: 3, name: 'Новая строка' });

	calls[0]?.deferred.reject(new Error('Не сохранилось'));
	await settle();
	expect(store.getState().edits.get(3)?.error).toBe('Не сохранилось');

	store.leaveNewRows();
	await settle();
	expect(calls).toHaveLength(1);
});

test('GE-9: при обновлении rows остальные поля в row берутся из свежей строки', async () => {
	const { store, calls, onSave } = createStore([first]);
	const fresh: Row = { ...first, city: 'Тула', date: new Date(2026, 0, 5, 9) };

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Новое имя' });
	store.setOptions({ rows: [fresh], getRowKey, onSave, manual: false });

	const edit = store.getState().edits.get(1);

	if (!edit) {
		throw new Error('Изменения пропали');
	}

	expect(store.merge(fresh, edit)).toEqual({ ...fresh, name: 'Новое имя' });

	store.leave();
	await settle();

	expect(calls).toHaveLength(1);
	expect(calls[0]?.changes[0]?.row).toEqual({ ...fresh, name: 'Новое имя' });
	expect(calls[0]?.changes[0]?.patch).toEqual({ name: 'Новое имя' });

	calls[0]?.deferred.resolve();
	await settle();
	expect(store.getState().edits.size).toBe(0);
});

test('GE-8: исправление после ошибки сразу убирает ошибку', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Ошибочное' });
	store.leave();
	await settle();
	calls[0]?.deferred.reject(new Error('Сервер недоступен'));
	await settle();
	expect(store.getState().edits.get(1)?.error).toBe('Сервер недоступен');

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Исправленное' });

	expect(store.getState().edits.get(1)?.error).toBeUndefined();
	expect(store.getState().edits.get(1)?.patch).toEqual({ name: 'Исправленное' });
});

test('GE-12: исправленная после ошибки новая строка снова уходит при leaveNewRows', async () => {
	const { store, calls } = createStore([first]);
	const fresh: Row = { id: 3, name: 'Новая', city: 'Тула', date: new Date(2026, 0, 3, 15) };

	store.add(fresh);
	store.open(fresh, 'name');
	store.change(activeOf(store), { name: 'Новая строка' });
	store.leave();
	store.leaveNewRows();
	await settle();
	expect(calls).toHaveLength(1);

	calls[0]?.deferred.reject(new Error('Не сохранилось'));
	await settle();

	store.open(fresh, 'name');
	store.change(activeOf(store), { name: 'Исправленная' });
	store.leave();
	store.leaveNewRows();
	await settle();

	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes[0]?.patch).toMatchObject({ id: 3, name: 'Исправленная' });

	calls[1]?.deferred.resolve();
	await settle();
	expect(store.getState().edits.size).toBe(0);
});

test('GE-12: новая строка с открытой ячейкой не сохраняется при leaveNewRows', async () => {
	const { store, calls } = createStore([first]);
	const fresh: Row = { id: 3, name: 'Новая', city: 'Тула', date: new Date(2026, 0, 3, 15) };

	store.add(fresh);
	store.open(fresh, 'name');
	store.change(activeOf(store), { name: 'Новая строка' });
	store.leaveNewRows();
	await settle();

	expect(calls).toHaveLength(0);
	expect(store.getState().active?.key).toBe(3);
});

test('GE-7: возврат прежнего значения во время запроса уходит вторым запросом', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Первое' });
	store.leave();
	await settle();
	expect(calls).toHaveLength(1);

	store.open(first, 'name');
	store.change(activeOf(store), { name: first.name });
	store.leave();
	await settle();
	expect(calls).toHaveLength(1);
	expect(store.getState().edits.get(1)?.isSaving).toBe(true);

	calls[0]?.deferred.resolve();
	await settle();

	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes).toEqual([
		{ key: 1, row: first, patch: { name: first.name }, isNew: false }
	]);

	calls[1]?.deferred.resolve();
	await settle();
	expect(store.getState().edits.size).toBe(0);
});

test('GE-9: при обновлении rows серверное значение возвращённого поля приходит, patch и getChangedColumns только по второй колонке', () => {
	const { store, calls, onSave } = createStore([first], true);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Новое имя' });
	store.open(first, 'city');
	store.change(activeOf(store), { city: 'Тула' });
	store.open(first, 'name');
	store.change(activeOf(store), { name: first.name });
	store.leave();

	const fresh: Row = { ...first, name: 'С сервера' };

	store.setOptions({ rows: [fresh], getRowKey, onSave, manual: true });

	const edit = store.getState().edits.get(1);

	if (!edit) {
		throw new Error('Изменения пропали');
	}

	expect(edit.patch).toEqual({ city: 'Тула' });
	expect(getChangedColumns(edit)).toEqual(['city']);
	expect(store.merge(fresh, edit)).toEqual({ ...fresh, city: 'Тула' });
	expect(calls).toHaveLength(0);
});

test('GE-8: onSave бросает ошибку сразу, после исправления следующий flush снова вызывает onSave и возвращает true', async () => {
	let shouldThrow = true;
	const onSave = vi.fn<(changes: ReadonlyArray<RowChange<Row>>) => Promise<void>>(() => {
		if (shouldThrow) {
			throw new Error('Нет связи');
		}

		return Promise.resolve();
	});
	const store = new CellEditStore<Row>({ rows: [first], getRowKey, onSave, manual: false });

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Ошибочное' });

	await expect(store.flush()).resolves.toBe(false);
	expect(onSave).toHaveBeenCalledTimes(1);
	expect(store.getState().edits.get(1)?.error).toBe('Нет связи');
	expect(store.getState().edits.get(1)?.isSaving).toBe(false);

	shouldThrow = false;
	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Исправленное' });

	await expect(store.flush()).resolves.toBe(true);
	expect(onSave).toHaveBeenCalledTimes(2);
	expect(onSave.mock.calls[1]?.[0]?.[0]?.patch).toEqual({ name: 'Исправленное' });
	expect(store.getState().edits.size).toBe(0);
});

test('GE-14: flush во время запроса не отправляет неверное значение открытой ячейки', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Анна 2' });
	store.leave();
	await settle();

	const flushed = store.flush();

	store.open(first, 'name');
	store.setCommit(() => false);
	store.change(activeOf(store), { name: '' });
	calls[0]?.deferred.resolve();
	expect(await flushed).toBe(false);
	expect(calls).toHaveLength(1);
	expect(store.getState().active).not.toBeNull();
});

test('GE-7: строка ждёт запроса, а в ней открыли ячейку: недописанное не уходит, после Esc уходит прежняя правка', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Анна 2' });
	store.leave();
	await settle();
	store.open(first, 'city');
	store.change(activeOf(store), { city: 'Тула' });
	store.leave();
	store.open(first, 'city');
	store.change(activeOf(store), { city: 'Ту' });
	calls[0]?.deferred.resolve();
	await settle();
	expect(calls).toHaveLength(1);

	store.cancel();
	await settle();
	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes[0]?.patch).toEqual({ city: 'Тула' });
});

test('GE-8: после Esc у строки остаётся прежняя ошибка, запрос сам не повторяется', async () => {
	const { store, calls } = createStore([first]);

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Анна 2' });
	store.leave();
	await settle();
	calls[0]?.deferred.reject(new Error('Занято'));
	await settle();
	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Анна 3' });
	store.cancel();
	await settle();
	expect(store.getState().edits.get(1)).toMatchObject({ patch: { name: 'Анна 2' }, error: 'Занято' });
	expect(calls).toHaveLength(1);
});

test('GE-12: Esc в новой строке, которая уже сохраняется, её не убирает', async () => {
	const { store, calls } = createStore([first]);

	store.add(second);
	store.leaveNewRows();
	await settle();
	store.open(second, 'name');
	store.cancel();
	expect(store.getState().edits.get(2)).toMatchObject({ isNew: true, isSaving: true });

	calls[0]?.deferred.reject(new Error('Занято'));
	await settle();
	expect(store.getState().edits.get(2)).toMatchObject({ isNew: true, error: 'Занято' });
});

test('GE-7: во время запроса приняли другое значение, потом набрали прежнее: Esc возвращает принятое', async () => {
	const { store, calls } = createStore([first]);
	const edit = (patch: Partial<Row>) => {
		store.open(first, 'name');
		store.change(activeOf(store), patch);
	};

	edit({ name: 'Анна 2' });
	store.leave();
	await settle();
	edit({ name: 'Анна 3', city: 'Тула' });
	store.leave();
	edit({ name: 'Анна 2' });
	calls[0]?.deferred.resolve();
	await settle();
	store.cancel();
	await settle();
	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes[0]?.patch).toEqual({ name: 'Анна 3', city: 'Тула' });
});

test('GE-7: запрос сохранил то же, что набрали снова, а до этого приняли другое: Esc возвращает принятое', async () => {
	const { store, calls } = createStore([first]);

	for (const name of ['Анна 2', 'Анна 3']) {
		store.open(first, 'name');
		store.change(activeOf(store), { name });
		store.leave();
		await settle();
	}

	store.open(first, 'name');
	store.change(activeOf(store), { name: 'Анна 2' });
	calls[0]?.deferred.resolve();
	await settle();
	store.cancel();
	await settle();
	expect(calls).toHaveLength(2);
	expect(calls[1]?.changes[0]?.patch).toEqual({ name: 'Анна 3' });
});

test('GE-12: новую строку поправили, пока она сохранялась: вторым запросом уходит уже правка', async () => {
	const { store, calls } = createStore([first]);

	store.add(second);
	store.leaveNewRows();
	await settle();
	store.open(second, 'city');
	store.change(activeOf(store), { city: 'Тула' });
	calls[0]?.deferred.resolve();
	await settle();
	store.leave();
	await settle();
	expect(calls[1]?.changes[0]).toMatchObject({ key: 2, isNew: false, patch: { city: 'Тула' } });
});
