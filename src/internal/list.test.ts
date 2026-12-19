import { describe, expect, test } from 'vitest';

import { findEntries, gatherGroups, type ListEntry, moveActive, toRows } from './list';

const make = (texts: string[], rest: Partial<ListEntry> = {}): ListEntry[] => (
	texts.map((text) => ({ id: text, text, item: null, ...rest }))
);
const ids = (entries: ListEntry[]) => entries.map(({ id }) => id);

describe('findEntries', () => {
	const entries = make(['Анна', 'Фёдор', 'Марианна', 'Åland']);

	test.each([
		['анн', ['Анна', 'Марианна']],
		['ФЕД', ['Фёдор']],
		['фёд', ['Фёдор']],
		[' аланд', []],
		['aland ', ['Åland']],
		['', ['Анна', 'Фёдор', 'Марианна', 'Åland']],
		['  ', ['Анна', 'Фёдор', 'Марианна', 'Åland']]
	])('«%s»', (query, expected) => {
		expect(ids(findEntries(entries, query))).toEqual(expected);
	});
});

describe('группы', () => {
	const entries = [
		...make(['а1'], { group: 'А' }),
		...make(['б1'], { group: 'Б' }),
		...make(['а2', 'а3'], { group: 'А' }),
		...make(['без группы'])
	];

	test('собраны вместе, порядок групп и пунктов как в данных', () => {
		expect(ids(gatherGroups(entries))).toEqual(['а1', 'а2', 'а3', 'б1', 'без группы']);
	});

	test('без групп массив прежний', () => {
		const plain = make(['а', 'б']);

		expect(gatherGroups(plain)).toBe(plain);
	});

	test('заголовок стоит перед первым пунктом группы', () => {
		const { rows, rowOf } = toRows(gatherGroups(entries));

		expect(rows.map((row) => 'group' in row ? `[${row.group}]` : row.entry.id)).toEqual([
			'[А]', 'а1', 'а2', 'а3', '[Б]', 'б1', 'без группы'
		]);
		expect(rowOf).toEqual([1, 2, 3, 5, 6]);
	});
});

describe('moveActive', () => {
	const entries = [
		...make(['0'], { disabled: true }),
		...make(['1', '2']),
		...make(['3'], { disabled: true }),
		...make(['4', '5']),
		...make(['6'], { disabled: true })
	];

	test.each([
		['ArrowDown', -1, 1],
		['ArrowDown', 2, 4],
		['ArrowDown', 5, -1],
		['ArrowUp', -1, 5],
		['ArrowUp', 4, 2],
		['ArrowUp', 1, -1],
		['Home', 5, 1],
		['End', 1, 5],
		['PageDown', 1, 4],
		['PageDown', -1, 2],
		['PageDown', 5, 5],
		['PageUp', 5, 2],
		['PageUp', 2, 1],
		['Enter', 1, -1]
	])('%s с %i: %i', (key, active, expected) => {
		expect(moveActive(entries, active, key, 2)).toBe(expected);
	});

	test('все недоступны или список пуст', () => {
		for (const list of [[], make(['0', '1'], { disabled: true })]) {
			for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']) {
				expect(moveActive(list, -1, key, 2)).toBe(-1);
			}
		}
	});
});
