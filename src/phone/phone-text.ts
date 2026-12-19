/*
    Чтение текста без правил номеров. Отдельным файлом: поле работает и до того, как правила загрузились.
*/

/** Цифры и плюс, если он стоит первым. */
export function cleanPhone(text: string): string {
	return (/^\D*\+/.test(text) ? '+' : '') + text.replace(/\D/g, '');
}

/** Первый номер из вставленного текста: цифры и плюс. Пустая строка, если номера нет. */
export function extractPhone(text: string): string {
	return cleanPhone(/(?:\+[\s(]*)?\d[\d\s().\u2010-\u2014-]*/.exec(text)?.[0] ?? '');
}

/** Есть ли в тексте цифры кроме первого номера: добавочный или второй номер. */
export function hasExtraDigits(text: string): boolean {
	return /\d/.test(text) && cleanPhone(text) !== extractPhone(text);
}
