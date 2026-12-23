import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';

import type { TreeKey } from '../tree-view';

type NativeProps = Omit<
	ComponentPropsWithRef<'input'>,
	'value' | 'defaultValue' | 'type' | 'role' | 'name' | 'children' | 'list' | 'min' | 'max' | 'step' | 'size' | `form${string}`
>;

/** Общее у одиночного и множественного выбора. `className` и `style` уходят на рамку поля. */
export interface CommonProps<T> extends NativeProps {
	/** Корневые узлы. */
	data: readonly T[];
	getKey: (node: T) => TreeKey;
	getChildren?: ((node: T) => readonly T[] | null | undefined) | undefined;
	/** Дети есть, хотя в данных их ещё нет. */
	hasChildren?: ((node: T) => boolean) | undefined;
	/** Загружает детей: страница кладёт их в свои данные. Отказ сворачивает узел. */
	onLoadChildren?: ((node: T) => Promise<unknown>) | undefined;
	getText: (node: T) => string;
	/** Своя разметка текста узла в списке. */
	renderItem?: ((node: T) => ReactNode) | undefined;
	loading?: boolean | undefined;
	expandedKeys?: readonly TreeKey[] | undefined;
	defaultExpandedKeys?: readonly TreeKey[] | undefined;
	onExpandedChange?: ((keys: readonly TreeKey[]) => void) | undefined;
	onOpenChange?: ((open: boolean) => void) | undefined;
	invalid?: boolean | undefined;
	style?: CSSProperties | undefined;
}

export interface SingleProps<T> extends CommonProps<T> {
	multiple?: false | undefined;
	value?: TreeKey | null | undefined;
	defaultValue?: TreeKey | null | undefined;
	onValueChange?: ((value: TreeKey | null, node: T | null) => void) | undefined;
	/** Выбранный узел, если среди `data` его может не быть. */
	selectedItem?: T | null | undefined;
}

export interface MultipleProps<T> extends CommonProps<T> {
	multiple: true;
	value?: readonly TreeKey[] | undefined;
	defaultValue?: readonly TreeKey[] | undefined;
	onValueChange?: ((value: TreeKey[], nodes: T[]) => void) | undefined;
	/** Отметка узла отмечает всех его потомков. */
	checkChildren?: boolean | undefined;
	/** Выбранные узлы, если среди `data` их может не быть. */
	selectedItems?: readonly T[] | undefined;
	/**
	 * `line`: названия через запятую, а когда их много, «12 из 40». `chips`: плашка на каждый пункт.
	 * @default 'line'
	 */
	display?: 'line' | 'chips' | undefined;
	/**
	 * Сколько названий помещается в одной строке.
	 * @default 3
	 */
	maxVisible?: number | undefined;
}

export type DropDownTreeProps<T> = SingleProps<T> | MultipleProps<T>;
