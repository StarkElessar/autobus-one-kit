import { readDate } from '../grid/data/read-date';
import type { SortDirection } from '../grid/query/query';

const isoDate = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** Не число и неверная дата тоже пустые: сравнивать их не с чем. */
const isEmpty = (value: unknown) =>
	value === null
	|| value === undefined
	|| typeof value === 'string' && value.trim() === ''
	|| Number.isNaN(value instanceof Date ? value.getTime() : value);

/** Время даты или строки даты ISO; остальное `null`. */
const toTime = (value: unknown): number | null =>
	value instanceof Date || typeof value === 'string' && isoDate.test(value)
		? readDate(value)?.getTime() ?? null
		: null;

/** Сравнение значений соседей: пустые в конце при возрастании, даты и числа по значению, текст по коллатору языка кита. */
export function compareSortValues(left: unknown, right: unknown, direction: SortDirection, collator: Intl.Collator): number {
	const leftEmpty = isEmpty(left);
	const rightEmpty = isEmpty(right);
	const leftTime = toTime(left);
	const rightTime = toTime(right);
	let result: number;

	if (leftEmpty || rightEmpty) {
		result = leftEmpty === rightEmpty ? 0 : leftEmpty ? 1 : -1;
	}
	else if (typeof left === 'number' && typeof right === 'number') {
		// две бесконечности дают NaN
		result = left === right ? 0 : left - right;
	}
	else if (typeof left === 'boolean' && typeof right === 'boolean') {
		result = Number(left) - Number(right);
	}
	else if (leftTime !== null && rightTime !== null) {
		result = leftTime - rightTime;
	}
	else if (typeof left === 'string' && typeof right === 'string') {
		result = collator.compare(left, right);
	}
	else {
		const leftText = typeof left === 'string'
			? left
			: typeof left === 'number' || typeof left === 'boolean'
				? String(left)
				: left instanceof Date ? String(left.getTime()) : '';
		const rightText = typeof right === 'string'
			? right
			: typeof right === 'number' || typeof right === 'boolean'
				? String(right)
				: right instanceof Date ? String(right.getTime()) : '';

		result = collator.compare(leftText, rightText);
	}

	if (result === 0) {
		return 0;
	}

	return direction === 'asc' ? result : -result;
}
