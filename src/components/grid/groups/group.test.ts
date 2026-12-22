import { expect, test } from 'vitest';

import type { GridColumn } from '../table/column';
import { LevelAction } from '../table/level-action';

import { createGroups, getActionGroups, getGroupColumns } from './group';

interface Order {
	city: string;
	client: string;
}

const columns: Array<GridColumn<Order>> = [
	{ id: 'city', cell: () => null, groupValue: ({ city }) => city },
	{ id: 'client', cell: () => null, groupValue: ({ client }) => client }
];
const rows: Order[] = [
	{ city: 'Минск', client: 'Анна' },
	{ city: 'Минск', client: 'Борис' },
	{ city: 'Тула', client: 'Анна' }
];
const groups = createGroups(rows, getGroupColumns(['city', 'client'], columns));
const [minsk, tula] = groups;
const [anna, boris] = minsk?.groups ?? [];
const tulaAnna = tula?.groups[0];

const getNames = (action: LevelAction, collapsed: Array<{ key: string } | undefined>) =>
	getActionGroups(action, groups, new Set(collapsed.map((group) => group?.key ?? ''))).map(({ values }) => values.join(' '));

test('GG-5: одинаковые значения разных колонок это разные группы', () => {
	const same = [{ city: 'Мир', client: 'Мир' }];
	const [byCity] = createGroups(same, getGroupColumns(['city'], columns));
	const [byClient] = createGroups(same, getGroupColumns(['client'], columns));

	expect(byCity?.key).not.toBe(byClient?.key);
	expect(anna?.key).not.toBe(tulaAnna?.key);
});

test('GG-6: «всё» берёт и группы внутри свёрнутых', () => {
	expect(getNames(LevelAction.CollapseAll, [minsk])).toEqual(['Минск Анна', 'Минск Борис', 'Тула', 'Тула Анна']);
	expect(getNames(LevelAction.ExpandAll, [minsk, anna])).toEqual(['Минск', 'Минск Анна']);
});

test('GG-6: «уровень» берёт только видимые группы: сворачивает самые глубокие, раскрывает самые верхние', () => {
	expect(getNames(LevelAction.CollapseLevel, [minsk])).toEqual(['Тула Анна']);
	expect(getNames(LevelAction.CollapseLevel, [minsk, tulaAnna])).toEqual(['Тула']);
	expect(getNames(LevelAction.ExpandLevel, [minsk, boris, tulaAnna])).toEqual(['Минск']);
	expect(getNames(LevelAction.ExpandLevel, [boris, tulaAnna])).toEqual(['Минск Борис', 'Тула Анна']);
	expect(getNames(LevelAction.ExpandLevel, [])).toEqual([]);
});
