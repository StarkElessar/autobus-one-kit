import {
	chevronDoubleDownIcon,
	chevronDoubleUpIcon,
	chevronDownIcon,
	chevronUpIcon,
	type IconDefinition
} from '#icons';

export const LevelAction = {
	CollapseLevel: 'collapse-level',
	CollapseAll: 'collapse-all',
	ExpandLevel: 'expand-level',
	ExpandAll: 'expand-all'
} as const;

export type LevelAction = typeof LevelAction[keyof typeof LevelAction];

/** Одни и те же иконки у групп грида, таблицы-дерева и дерева. */
export const levelIcons: Readonly<Record<LevelAction, IconDefinition>> = {
	[LevelAction.CollapseLevel]: chevronUpIcon,
	[LevelAction.CollapseAll]: chevronDoubleUpIcon,
	[LevelAction.ExpandLevel]: chevronDownIcon,
	[LevelAction.ExpandAll]: chevronDoubleDownIcon
};
