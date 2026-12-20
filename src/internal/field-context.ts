import { createContext, type RefObject, useContext, useId, useLayoutEffect } from 'react';

export interface FieldContextValue {
	labelId: string;
	/** Текст ошибки, пустая строка значит «ошибки нет». */
	error: string;
	/** Ошибка, которую нашёл сам контрол. Остальные контролы поля она не подсвечивает. */
	controlError: string;
	required: boolean;
	/** Правка: видны контролы. Иначе просмотр: видны значения. */
	editing: boolean;
	/** Место контролов: сюда переводит фокус клик по подписи. */
	controlRef: RefObject<HTMLDivElement | null>;
	/** Публичное значение контрола изменилось. */
	onEdit: () => void;
	/** Ошибка, которую нашёл сам контрол, например неверная дата. Пустая строка её снимает. */
	onControlError: (controlId: string, error: string) => void;
}

/** Связь частей `Field` между собой и с контролами. Вне поля `null`. */
export const FieldContext = createContext<FieldContextValue | null>(null);

/** Режим строк, которые не задали свой. */
export const FieldModeContext = createContext(true);

interface FieldControlProps {
	'invalid'?: boolean | undefined;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
}

/** Что контрол узнаёт от `Field`: ошибку и подпись. Имя, которое задала страница, остаётся. */
export function useFieldControl({
	invalid = false,
	'aria-label': label,
	'aria-labelledby': labelledBy
}: FieldControlProps) {
	const field = useContext(FieldContext);

	return {
		invalid: invalid || Boolean(field?.error),
		labelledBy: labelledBy ?? (label === undefined ? field?.labelId : undefined)
	};
}

/** Передаёт полю ошибку, которую нашёл сам контрол. Подсвечивает себя он тоже сам. */
export function useControlError(error: string): void {
	const id = useId();
	const report = useContext(FieldContext)?.onControlError;

	useLayoutEffect(
		() => {
			report?.(id, error);

			return () => {
				report?.(id, '');
			};
		},
		[report, id, error]
	);
}
