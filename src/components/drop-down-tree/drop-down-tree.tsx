import type { DropDownTreeProps } from './drop-down-tree-types';
import { MultipleTree } from './multiple-tree';
import { SingleTree } from './single-tree';

export type { DropDownTreeProps } from './drop-down-tree-types';

/** Выбор узла или нескольких узлов дерева в выпадающем списке с поиском. */
export function DropDownTree<T>(props: DropDownTreeProps<T>) {
	if (props.multiple === true) {
		return <MultipleTree {...props}/>;
	}

	return <SingleTree {...props}/>;
}
