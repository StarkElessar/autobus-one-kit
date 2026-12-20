import type { RowKey } from '../table/column';

/** Несохранённые изменения одной строки. */
export interface RowChange<T> {
	key: RowKey;
	/** Строка вместе с изменениями. */
	row: T;
	/** Только изменённые поля. У новой строки все. */
	patch: Partial<T>;
	isNew: boolean;
}

export interface RowEdit<T> {
	/** Строка, к которой относятся изменения, если её уже нет у грида. */
	row: T;
	patch: Partial<T>;
	isNew: boolean;
	/** Какие поля меняли в каких колонках. */
	columns: ReadonlyMap<string, readonly string[]>;
	isSaving: boolean;
	/** Текст ошибки. `undefined`: ошибки не было. */
	error: string | undefined;
}

/** Открытая ячейка. Новый объект при каждом открытии. */
export interface ActiveCell {
	key: RowKey;
	columnId: string;
}

/** Что осталось от изменений строки, когда `saved` сохранилось: исправленное, пока шёл запрос. */
const getRest = <T extends object>(edit: RowEdit<T> | undefined, saved: Partial<T>): RowEdit<T> | undefined => {
	const patch = edit ? getDifference(edit.patch, saved) : {};

	return edit && !isEmpty(patch) ? { ...edit, patch, isNew: false, isSaving: false } : undefined;
};

interface RenderedCell<T> {
	row: T;
	columnId: string;
}

export interface CellEditState<T> {
	edits: ReadonlyMap<RowKey, RowEdit<T>>;
	active: ActiveCell | null;
}

export interface CellEditOptions<T> {
	rows: readonly T[];
	getRowKey: (row: T) => RowKey;
	onSave: (changes: ReadonlyArray<RowChange<T>>) => Promise<void>;
	manual: boolean;
}

const isSameValue = (first: unknown, second: unknown) =>
	Object.is(first, second) || (first instanceof Date && second instanceof Date && first.getTime() === second.getTime());

/** Поля `patch`, которые отличаются от `row`. */
const getDifference = <T extends object>(patch: Partial<T>, row: Partial<T>) =>
	Object.fromEntries(
		Object.entries(patch).filter(([name, value]) => !isSameValue(value, row[name as keyof T]))
	) as Partial<T>;

/** Колонки, в которых есть несохранённое. */
export const getChangedColumns = <T>({ columns, patch }: RowEdit<T>) =>
	[...columns].filter(([, fields]) => fields.some((field) => field in patch)).map(([columnId]) => columnId);

const isEmpty = (value: object) => Object.keys(value).length === 0;

/** Открытая ячейка и несохранённое. Живёт вне React: сохранение идёт, пока грид перерисовывается. */
export class CellEditStore<T extends object> {
	private options: CellEditOptions<T>;
	private state: CellEditState<T> = { edits: new Map(), active: null };
	private readonly listeners = new Set<() => void>();
	/** Отрисованные ячейки, которые можно править. */
	private readonly cells = new Map<Element, RenderedCell<T>>();
	/** Единственная ячейка, в которую приводит Tab: где были в последний раз, иначе первая на экране. */
	private tabStop: Element | undefined;
	/** Изменения строки до открытия ячейки: их возвращает Esc. */
	private before: RowEdit<T> | undefined;
	private last: ActiveCell | null = null;
	private isTabStopPlanned = false;
	/** Новая строка, которая ещё не отрисована: откроется её первая ячейка. */
	private addedKey: RowKey | undefined;
	/** Забирает у контрола значение, которое он показывает, но ещё не сообщил. `false`: оно неверное. Есть, пока ячейка открыта. */
	private commit: (() => boolean) | null = null;
	private readonly merged = new WeakMap<RowEdit<T>, { base: T; row: T }>();
	/** Строки, сохранение которых ждёт, пока закроют ячейку. */
	private readonly postponed = new Set<RowKey>();
	/** Запросы, на которые ещё не ответили. */
	private readonly requests = new Map<RowKey, Promise<boolean>>();

	constructor(options: CellEditOptions<T>) {
		this.options = options;
	}

	readonly subscribe = (listener: () => void) => {
		this.listeners.add(listener);

		return () => {
			this.listeners.delete(listener);
		};
	};

	readonly getState = () => this.state;

	setOptions(options: CellEditOptions<T>) {
		this.options = options;
	}

	/** Возвращает функцию, которая убирает `commit`, если его уже не заменила другая ячейка. */
	setCommit(commit: () => boolean) {
		this.commit = commit;

		return () => {
			if (this.commit === commit) {
				this.commit = null;
			}
		};
	}

	/** Строка вместе с изменениями. Объект один и тот же, пока не изменилось ни то, ни другое: лишний раз строка не перерисуется. */
	merge(base: T, edit: RowEdit<T>) {
		const known = this.merged.get(edit);

		if (known?.base === base) {
			return known.row;
		}

		const row = { ...base, ...edit.patch };

		this.merged.set(edit, { base, row });

		return row;
	}

	register(cell: Element, row: T, columnId: string) {
		this.cells.set(cell, { row, columnId });
		this.planTabStop();

		// ячейки строки приходят по порядку, первая и нужна
		if (this.options.getRowKey(row) === this.addedKey) {
			this.addedKey = undefined;
			this.open(row, columnId);
		}

		return () => {
			this.cells.delete(cell);
			this.planTabStop();
		};
	}

	open(row: T, columnId: string) {
		const key = this.options.getRowKey(row);
		const { active } = this.state;

		if (active?.key === key && active.columnId === columnId) {
			return;
		}

		if (this.leave()) {
			this.before = this.state.edits.get(key);
			this.setActive({ key, columnId });
		}
	}

	/** Новая строка. Уже открытая не пропадает: их может быть несколько. `false`: сначала надо исправить открытую ячейку. */
	add(row: T) {
		const key = this.options.getRowKey(row);

		if (!this.leave()) {
			return false;
		}

		this.setEdit(key, { row, patch: {}, isNew: true, columns: new Map(), isSaving: false, error: undefined });
		this.addedKey = key;

		return true;
	}

	/** Контрол, который закрывается, может сообщить значение уже после закрытия: `cell` говорит, чьё оно. */
	change(cell: ActiveCell, patch: Partial<T>) {
		if (this.state.active !== cell) {
			return;
		}

		const { key, columnId } = cell;
		const row = this.findRow(key);
		const edit = this.state.edits.get(key);

		if (row) {
			const fields = new Set([...edit?.columns.get(columnId) ?? [], ...Object.keys(patch)]);

			this.setEdit(key, {
				row,
				isNew: false,
				isSaving: false,
				...edit,
				// исправили: прежняя ошибка уже не об этом
				error: undefined,
				patch: { ...edit?.patch, ...patch },
				columns: new Map(edit?.columns).set(columnId, [...fields])
			});
		}
	}

	/** Закрывает ячейку и возвращает то, что в ней было. Новую строку убирает. */
	cancel() {
		const { active } = this.state;

		if (!active) {
			return;
		}

		const { key } = active;
		const { before } = this;
		const current = this.state.edits.get(key);

		this.setActive(null);

		if (current?.isNew && !current.isSaving) {
			this.setEdit(key, undefined);
		}
		else if (current ?? before) {
			// состояние запроса берём нынешнее: пока ячейка была открыта, строка могла сохраниться
			this.setEdit(key, before && { ...before, isSaving: current?.isSaving ?? false, error: current?.error ?? before.error });
			this.cleanPatch(key);

			if (this.postponed.delete(key)) {
				this.saveChanged(key);
			}
		}
	}

	/**
	 * Закрывает ячейку. Изменённая строка сохраняется, новая ждёт, пока из неё уйдут.
	 * `false`: значение неверное, ячейка осталась открытой.
	 */
	leave() {
		const { active } = this.state;

		if (!this.closeCell()) {
			return false;
		}

		if (active) {
			this.saveChanged(active.key);
		}

		return true;
	}

	/** Ячейка пропала с экрана или её запретили править: закрывает в любом случае. Неверное значение не сохраняется. */
	close() {
		if (!this.leave()) {
			this.cancel();
		}

		this.leaveNewRows();
	}

	/** Из новых строк ушли. */
	leaveNewRows() {
		// после неудачи ждём, пока в строке что-нибудь исправят, иначе каждый клик по странице повторял бы запрос
		const keys = [...this.state.edits]
			.filter(([key, { isNew, error }]) => isNew && error === undefined && key !== this.state.active?.key)
			.map(([key]) => key);

		if (!this.options.manual && keys.length) {
			void this.save(keys);
		}
	}

	/** Сохраняет всё. `false`: что-то не сохранилось. */
	async flush() {
		// пока шёл запрос, могли открыть и поправить ещё одну ячейку
		while (this.closeCell()) {
			if (!this.state.edits.size) {
				return true;
			}

			if (!await this.save([...this.state.edits.keys()])) {
				return false;
			}
		}

		return false;
	}

	/** `false`: значение неверное, ячейка осталась открытой. */
	private closeCell() {
		const { active } = this.state;

		if (!active) {
			return true;
		}

		if (this.commit?.() === false) {
			return false;
		}

		this.setActive(null);
		this.postponed.delete(active.key);
		this.cleanPatch(active.key);

		return true;
	}

	private saveChanged(key: RowKey) {
		const edit = this.state.edits.get(key);

		if (edit && !edit.isNew && !this.options.manual) {
			void this.save([key]);
		}
	}

	private async save(keys: readonly RowKey[]): Promise<boolean> {
		// строка, которая уже сохраняется, уйдёт следующим запросом
		if (this.getRequests(keys).length) {
			await Promise.all(this.getRequests(keys));
		}

		const openedKey = this.state.active?.key;

		// пока ждали, в строке открыли ячейку: недописанное не уходит, строка сохранится, когда её закроют
		if (openedKey !== undefined && keys.includes(openedKey)) {
			this.postponed.add(openedKey);
		}

		const free = keys.filter((key) => this.state.edits.has(key) && !this.requests.has(key) && key !== openedKey);

		if (!free.length) {
			return (await Promise.all(this.getRequests(keys))).every(Boolean);
		}

		const sends = this.options.manual ? [this.send(free)] : free.map((key) => this.send([key]));

		return (await Promise.all(sends)).every(Boolean);
	}

	private getRequests(keys: readonly RowKey[]) {
		return keys.flatMap((key) => this.requests.get(key) ?? []);
	}

	private send(keys: readonly RowKey[]) {
		const changes = keys.flatMap((key): Array<RowChange<T>> => {
			const edit = this.state.edits.get(key);

			if (!edit) {
				return [];
			}

			const row = { ...this.findRow(key) ?? edit.row, ...edit.patch };

			return [{ key, row, patch: edit.isNew ? row : edit.patch, isNew: edit.isNew }];
		});

		for (const key of keys) {
			this.updateEdit(key, { isSaving: true, error: undefined });
		}

		const request = this.request(changes);

		for (const key of keys) {
			this.requests.set(key, request);
		}

		return request;
	}

	private async request(changes: ReadonlyArray<RowChange<T>>) {
		try {
			// `onSave` может бросить ошибку сразу: к этому времени запрос уже записан в `requests`
			await Promise.resolve();
			await this.options.onSave(changes);
		}
		catch (error) {
			for (const { key } of changes) {
				this.requests.delete(key);
				this.updateEdit(key, { isSaving: false, error: error instanceof Error ? error.message : '' });
			}

			return false;
		}

		for (const { key, patch } of changes) {
			this.requests.delete(key);
			this.setEdit(key, getRest(this.state.edits.get(key), patch));

			// Esc вернёт то, что было до открытия, но уже без сохранённого
			if (this.state.active?.key === key) {
				this.before = getRest(this.before, patch);
			}
		}

		return true;
	}

	/** Вернули прежнее значение поля: сохранять его не нужно. */
	private cleanPatch(key: RowKey) {
		const edit = this.state.edits.get(key);

		// у строки, которая сохраняется, прежнее значение на сервере уже меняется
		if (!edit || edit.isNew || edit.isSaving) {
			return;
		}

		const patch = getDifference(edit.patch, this.findRow(key) ?? edit.row);

		this.setEdit(key, isEmpty(patch) ? undefined : { ...edit, patch });
	}

	private findRow(key: RowKey) {
		const { rows, getRowKey } = this.options;

		return rows.find((row) => getRowKey(row) === key) ?? this.state.edits.get(key)?.row;
	}

	private updateEdit(key: RowKey, change: Partial<RowEdit<T>>) {
		const edit = this.state.edits.get(key);

		if (edit) {
			this.setEdit(key, { ...edit, ...change });
		}
	}

	private setEdit(key: RowKey, edit: RowEdit<T> | undefined) {
		const edits = new Map(this.state.edits);

		if (edit) {
			edits.set(key, edit);
		}
		else {
			edits.delete(key);
		}

		this.setState({ ...this.state, edits });
	}

	private setActive(active: ActiveCell | null) {
		this.last = active ?? this.last;
		this.planTabStop();
		this.setState({ ...this.state, active });
	}

	/** Ячейки приходят и уходят десятками, а пересчитать нужно один раз. */
	private planTabStop() {
		if (!this.isTabStopPlanned) {
			this.isTabStopPlanned = true;
			queueMicrotask(() => {
				this.isTabStopPlanned = false;
				this.moveTabStop();
			});
		}
	}

	/** Мимо React: иначе каждая прокрутка перерисовывала бы строку. */
	private moveTabStop() {
		const next = this.state.active ? undefined : this.findTabStop();

		if (next !== this.tabStop) {
			this.tabStop?.setAttribute('tabindex', '-1');
			next?.setAttribute('tabindex', '0');
			this.tabStop = next;
		}
	}

	private findTabStop() {
		const cells = [...this.cells.keys()];
		const last = cells.find((cell) => {
			const known = this.cells.get(cell);

			return known && known.columnId === this.last?.columnId && this.options.getRowKey(known.row) === this.last.key;
		});

		if (last || (this.tabStop && this.cells.has(this.tabStop))) {
			return last ?? this.tabStop;
		}

		return cells.reduce<Element | undefined>(
			(first, cell) => first && first.compareDocumentPosition(cell) & Node.DOCUMENT_POSITION_FOLLOWING ? first : cell,
			undefined
		);
	}

	private setState(state: CellEditState<T>) {
		this.state = state;

		for (const listener of this.listeners) {
			listener();
		}
	}
}
