/** Где узел стоит в дереве и как его слышит скринридер. */
export interface TreeRowInfo {
	/** У корней 0. */
	level: number;
	hasChildren: boolean;
	expanded: boolean;
	/** Место среди соседей, с нуля. */
	siblingIndex: number;
	siblingCount: number;
	check?: 'true' | 'false' | 'mixed';
	/** Узел нашёлся поиском. */
	isMatch?: boolean;
	/** Дети есть, хотя в данных их ещё нет. */
	isMissing?: boolean;
	/** Узел раскрыт, и его дети сейчас загружаются. */
	isLoading?: boolean;
}
