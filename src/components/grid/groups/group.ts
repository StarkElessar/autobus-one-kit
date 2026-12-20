import type { GridColumn, GroupValue } from '../table/column';

export const indentPrefix = '$group-';

export const isGroupIndent = ({ id }: { id: string }) => id.startsWith(indentPrefix);

export interface GridGroup<T> {
	/** Одинаков после каждой загрузки: складывается из колонок и значений от верхней группы до этой. */
	key: string;
	column: GridColumn<T>;
	/** Уровень вложенности, с нуля. */
	level: number;
	/** Значения от верхней группы до этой. */
	values: readonly GroupValue[];
	/** Загруженные строки, вместе со строками вложенных групп. */
	rows: readonly T[];
	/** Вложенные группы. */
	groups: ReadonlyArray<GridGroup<T>>;
}

/** Колонки, по которым и правда можно группировать. */
export const getGroupColumns = <T>(ids: readonly string[], columns: ReadonlyArray<GridColumn<T>>) =>
	ids.flatMap((id) => columns.find((column) => column.id === id && column.groupValue) ?? []);

/** Одинаковые значения всегда в одной группе, порядок групп по первой строке. */
export const createGroups = <T>(
	rows: readonly T[],
	columns: ReadonlyArray<GridColumn<T>>,
	parent?: Pick<GridGroup<T>, 'level' | 'values'>
): Array<GridGroup<T>> => {
	const level = parent ? parent.level + 1 : 0;
	const column = columns[level];

	if (!column) {
		return [];
	}

	const byValue = new Map<GroupValue, T[]>();

	for (const row of rows) {
		const value = column.groupValue?.(row) ?? null;
		const known = byValue.get(value);

		if (known) {
			known.push(row);
		}
		else {
			byValue.set(value, [row]);
		}
	}

	return [...byValue].map(([value, own]) => {
		const values = [...parent?.values ?? [], value];

		return {
			key: JSON.stringify(values.map((item, index) => [columns[index]?.id, item])),
			column,
			level,
			values,
			rows: own,
			groups: createGroups(own, columns, { level, values })
		};
	});
};

/** Группы со всеми вложенными. */
const getAllGroups = <T>(groups: ReadonlyArray<GridGroup<T>>): Array<GridGroup<T>> =>
	groups.flatMap((group) => [group, ...getAllGroups(group.groups)]);

/** Группы, у которых виден заголовок. */
const getShownGroups = <T>(groups: ReadonlyArray<GridGroup<T>>, collapsed: ReadonlySet<string>): Array<GridGroup<T>> =>
	groups.flatMap((group) => [group, ...collapsed.has(group.key) ? [] : getShownGroups(group.groups, collapsed)]);

export const LevelAction = {
	CollapseLevel: 'collapse-level',
	CollapseAll: 'collapse-all',
	ExpandLevel: 'expand-level',
	ExpandAll: 'expand-all'
} as const;

export type LevelAction = typeof LevelAction[keyof typeof LevelAction];

/** Группы, которые должна свернуть или раскрыть кнопка. Пустой список: ей нечего делать. */
export const getActionGroups = <T>(action: LevelAction, groups: ReadonlyArray<GridGroup<T>>, collapsed: ReadonlySet<string>) => {
	const isCollapsing = action === LevelAction.CollapseAll || action === LevelAction.CollapseLevel;
	const isWhole = action === LevelAction.CollapseAll || action === LevelAction.ExpandAll;
	const suitable = (isWhole ? getAllGroups(groups) : getShownGroups(groups, collapsed))
		.filter(({ key }) => collapsed.has(key) !== isCollapsing);

	if (isWhole) {
		return suitable;
	}

	const levels = suitable.map(({ level }) => level);
	const level = isCollapsing ? Math.max(...levels) : Math.min(...levels);

	return suitable.filter((group) => group.level === level);
};
