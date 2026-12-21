/** Ключ частей формы, которые нужны `FormField` и `FormMessage`, а странице нет. */
export const formParts = Symbol('formParts');

export interface FormParts {
	/** Отмечает строки формы на странице: по нему ищется первая с ошибкой. */
	id: string;
	/** Видимая ошибка поля, пустая строка значит «нет». */
	errorOf: (name: string) => string;
	isRequired: (name: string) => boolean;
	hasControlError: (name: string) => boolean;
	/** Общая строка: ошибка сохранения и ошибки полей, у которых нет строки на экране. */
	messages: readonly string[];
	/** Строка поля появилась на экране. Возвращает функцию, которая её убирает. */
	register: (name: string) => () => void;
	/** Ошибка, которую нашёл сам контрол. Пустая строка её снимает. */
	reportControlError: (name: string, error: string) => void;
}
