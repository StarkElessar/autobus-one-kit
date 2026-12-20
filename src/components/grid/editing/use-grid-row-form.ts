import { useRef, useState } from 'react';

import type { GridFeature } from '../table/feature';

export interface GridRowFormOptions<T> {
	/** Сохраняет строку. Завершился: форма закрывается. Ошибка: остаётся открытой вместе с введённым. */
	onSave: (row: T, info: { isNew: boolean }) => Promise<void>;
	/** Какие строки двойной клик не открывает. */
	canEdit?: ((row: T) => boolean) | undefined;
}

interface FormState<T> {
	row: T;
	isNew: boolean;
	isSaving: boolean;
	error: unknown;
}

export interface GridRowForm<T> extends Omit<FormState<T>, 'row'> {
	/** Для `features`: открывает строку двойным кликом. */
	feature: GridFeature<T>;
	/** Строка, которую правят, вместе с изменениями. `null`: форма закрыта. */
	row: T | null;
	/** Открывает строку на правку, например из меню. */
	open: (row: T) => void;
	/** Открывает новую запись с этими значениями. */
	add: (row: T) => void;
	/** Пока идёт сохранение, ничего не меняет: поля на это время сделайте недоступными. */
	change: (patch: Partial<T>) => void;
	/** `true`: сохранилось. Пока идёт сохранение, повторный вызов ничего не делает. */
	save: () => Promise<boolean>;
	/** Закрывает без сохранения. */
	close: () => void;
}

/** Правка строки в окне. Само окно собирает страница, форма хранит копию строки и следит за сохранением. */
export function useGridRowForm<T extends object>({ onSave, canEdit }: GridRowFormOptions<T>): GridRowForm<T> {
	const [form, setForm] = useState<FormState<T> | null>(null);
	/** Номер открытой формы. Ответ на запрос прежней новую не трогает. */
	const sessionRef = useRef(0);
	const isSavingRef = useRef(false);

	const start = (row: T, isNew: boolean) => {
		sessionRef.current++;
		isSavingRef.current = false;
		setForm({ row: { ...row }, isNew, isSaving: false, error: undefined });
	};
	const open = (row: T) => {
		start(row, false);
	};

	const close = () => {
		sessionRef.current++;
		isSavingRef.current = false;
		setForm(null);
	};

	return {
		row: form && form.row,
		isNew: form?.isNew ?? false,
		isSaving: form?.isSaving ?? false,
		error: form?.error,
		open,
		add: (row) => {
			start(row, true);
		},
		change: (patch) => {
			setForm((current) => current && !current.isSaving ? { ...current, row: { ...current.row, ...patch } } : current);
		},
		save: async () => {
			if (!form || isSavingRef.current) {
				return false;
			}

			const { row, isNew } = form;
			const session = sessionRef.current;

			isSavingRef.current = true;
			setForm({ ...form, isSaving: true, error: undefined });

			try {
				await onSave(row, { isNew });
			}
			catch (error) {
				if (session === sessionRef.current) {
					isSavingRef.current = false;
					setForm((current) => current && { ...current, isSaving: false, error });
				}

				return false;
			}

			if (session === sessionRef.current) {
				close();
			}

			return true;
		},
		close,
		feature: {
			onRowDoubleClick: (row, _column, event) => {
				if ((canEdit?.(row) ?? true) && !event.currentTarget.closest('fieldset:disabled')) {
					open(row);
				}
			}
		}
	};
}
