import { createDate } from '#internal/date/date';
import { formatDate } from '#internal/date/date-text';

import type { ExcelValue } from '../table/column';

import { toCellText } from './xml-text';

export interface CellContent {
	/** Атрибут типа и содержимое `<c>`. */
	type: string;
	body: string;
	/** Вид, если страница своего не задала. */
	format?: string | undefined;
	wrap?: boolean | undefined;
}

/** В Excel есть 29 февраля 1900 года, которого не было: до этого дня номера дат сдвинуты. */
const firstDate = createDate(1900, 2, 1);

/** Номер дня с 1900 года, время это дробная часть. Считается по часам пользователя. */
const toSerial = (date: Date) => {
	const utc = Date.UTC(
		date.getFullYear(),
		date.getMonth(),
		date.getDate(),
		date.getHours(),
		date.getMinutes(),
		date.getSeconds(),
		date.getMilliseconds()
	);

	return utc / 86_400_000 + 25_569;
};

const createText = (text: string): CellContent => ({
	type: ' t="inlineStr"',
	body: `<is><t xml:space="preserve">${toCellText(text)}</t></is>`,
	wrap: /[\n\r]/.test(text)
});

const createNumber = (value: number, format?: string): CellContent => ({ type: '', body: `<v>${String(value)}</v>`, format });

/** Значение ячейки в виде XML. `null`: ячейка пустая. */
export const createContent = (value: ExcelValue): CellContent | null => {
	if (value === null || value === undefined || value === '') {
		return null;
	}

	if (typeof value === 'string') {
		return createText(value);
	}

	if (typeof value === 'boolean') {
		return { type: ' t="b"', body: `<v>${value ? '1' : '0'}</v>` };
	}

	if (!Number.isFinite(Number(value))) {
		return null;
	}

	if (typeof value === 'number') {
		return createNumber(value);
	}

	if (value < firstDate) {
		return createText(formatDate(value));
	}

	const serial = toSerial(value);

	return createNumber(serial, Number.isInteger(serial) ? 'dd.mm.yyyy' : 'dd.mm.yyyy hh:mm');
};
