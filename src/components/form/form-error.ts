/**
 * Сервер отказал в сохранении. Бросается из `onSave`: тексты из `fields` встают под поля с этими именами,
 * `message` и тексты полей, которых нет на экране, показывает общая строка.
 */
export class FormError extends Error {
	readonly fields: Readonly<Record<string, string>>;

	constructor(message: string, fields: Readonly<Record<string, string>> = {}) {
		super(message);
		this.name = 'FormError';
		this.fields = fields;
	}
}
