/** День для атрибутов разметки: `2026-12-23`. */
export const getDayKey = (date: Date): string => [
	String(date.getFullYear()).padStart(4, '0'),
	String(date.getMonth() + 1).padStart(2, '0'),
	String(date.getDate()).padStart(2, '0')
].join('-');
