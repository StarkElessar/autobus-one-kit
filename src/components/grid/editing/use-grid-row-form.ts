import { useEffect, useState } from 'react';

import type { FormOptions } from '#components/form';

import type { GridFeature } from '../table/feature';

/** Какую запись правит окно. */
export type RowInfo<R> = { isNew: true; row: null } | { isNew: false; row: R };

/** Значения формы для строки. Окно закрыли раньше ответа: `signal` отменяет запрос. */
export type RowLoad<R, F> = (row: R, options: { signal: AbortSignal }) => F | Promise<F>;

interface RowFormBaseOptions<R, F> extends Pick<FormOptions<F>, 'required' | 'validate'> {
	/** Завершился: окно закрывается. Ошибка: остаётся вместе с введённым, отказ по полям бросайте как `FormError`. */
	onSave: (values: F, info: RowInfo<R>) => Promise<void>;
	/** Какие строки двойной клик не открывает. */
	canEdit?: ((row: R) => boolean) | undefined;
}

/** Без `load` форма получает копию строки, поэтому `load` можно не задавать, только когда строка подходит форме. */
export type GridRowFormOptions<R, F = R> = RowFormBaseOptions<R, F>
	& ([R] extends [F] ? { load?: RowLoad<R, F> | undefined } : { load: RowLoad<R, F> });

/** Значения окна: готовые, запрос или ошибка, которую `load` бросил сразу. */
export type RowSource<F> = { values: F } | { promise: Promise<F> } | { error: unknown };

export interface RowSession<R, F> {
	/** Новое окно, даже если открыли ту же строку. */
	key: number;
	info: RowInfo<R>;
	source: RowSource<F>;
	/** Отменяет загрузку, когда окно закрыли, открыли другое или страница ушла. */
	controller: AbortController | null;
}

/** Ключ частей, которые нужны `GridRowWindow`, а странице нет. */
export const gridRowFormParts = Symbol('gridRowFormParts');

export interface GridRowForm<R, F = R> {
	/** Для `features`: открывает строку двойным кликом. */
	feature: GridFeature<R>;
	/** Открывает строку на правку, например из меню. */
	open: (row: R) => void;
	/** Открывает новую запись с этими значениями. */
	add: (values: F) => void;
	/** Закрывает без сохранения и без вопроса. */
	close: () => void;
	readonly [gridRowFormParts]: {
		session: RowSession<R, F> | null;
		options: GridRowFormOptions<R, F>;
	};
}

/** Правка строки в окне. Окно рисует `GridRowWindow`, значения и проверки живут в форме внутри него. */
export function useGridRowForm<R extends object, F extends object = R>(options: GridRowFormOptions<R, F>): GridRowForm<R, F> {
	const [session, setSession] = useState<RowSession<R, F> | null>(null);
	const { load, canEdit } = options as RowFormBaseOptions<R, F> & { load?: RowLoad<R, F> | undefined };

	const start = (info: RowInfo<R>, source: RowSource<F>, controller: AbortController | null = null) => {
		setSession((last) => ({ key: (last?.key ?? 0) + 1, info, source, controller }));
	};

	/** Запрос уходит сразу: значения, которые `load` вернул без ожидания, окно показывает без индикатора. */
	const open = (row: R) => {
		const info = { isNew: false, row } as const;

		if (!load) {
			// без load типы строки и формы совпадают: так велит GridRowFormOptions
			start(info, { values: { ...row } as unknown as F });

			return;
		}

		const controller = new AbortController();

		try {
			const result = load(row, { signal: controller.signal });

			start(info, result instanceof Promise ? { promise: result } : { values: result }, controller);
		}
		catch (error) {
			start(info, { error });
		}
	};

	// окно закрыли, открыли другое или страницу покинули: загрузка прежнего не нужна
	useEffect(
		() => () => {
			session?.controller?.abort();
		},
		[session]
	);

	return {
		open,
		add: (values) => {
			start({ isNew: true, row: null }, { values });
		},
		close: () => {
			setSession(null);
		},
		feature: {
			onRowDoubleClick: (row, _column, event) => {
				if ((canEdit?.(row) ?? true) && !event.currentTarget.closest('fieldset:disabled')) {
					open(row);
				}
			}
		},
		[gridRowFormParts]: { session, options }
	};
}
