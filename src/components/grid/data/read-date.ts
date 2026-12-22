/** `null`: это не дата. Строку без времени браузер считает полуночью по Гринвичу, а это день пользователя. */
export const readDate = (value: Date | string) => {
	const date = value instanceof Date ? value : new Date(/^\d{4}(?:-\d{2}){0,2}$/.test(value) ? `${value}T00:00` : value);

	return Number.isNaN(date.getTime()) ? null : date;
};
