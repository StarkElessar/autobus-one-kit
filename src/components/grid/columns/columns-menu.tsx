import { Menu } from '#components/menu';
import { chevronLeftIcon, chevronRightIcon, columnsIcon, lockIcon, setColumnPositionIcon, unlockIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';

import type { GridColumn } from '../table/column';

import { getListedColumns, moveColumn } from './columns-state';

interface ColumnsMenuProps<T> {
	/** Колонка, чьё меню открыто. */
	column: GridColumn<T>;
	/** Все колонки, вместе со скрытыми. */
	columns: ReadonlyArray<GridColumn<T>>;
	onVisibleToggle: (columnId: string, isVisible: boolean) => void;
	onPinnedChange: (pinned: boolean) => void;
	onOrderChange: (order: readonly string[]) => void;
}

/** Набор колонок и место колонки в её меню. */
export function ColumnsMenu<T>({
	column,
	columns,
	onVisibleToggle,
	onPinnedChange,
	onOrderChange
}: ColumnsMenuProps<T>) {
	const translate = useTranslate();
	const listed = getListedColumns(columns);
	const isLast = listed.filter(({ hidden }) => !hidden).length === 1;
	const { pinned = false } = column;

	const renderMove = (step: 1 | -1) => {
		const order = moveColumn(columns, column.id, step);

		return (
			<Menu.Item
				icon={step === 1 ? chevronRightIcon : chevronLeftIcon}
				disabled={!order}
				onSelect={() => {
					if (order) {
						onOrderChange(order);
					}
				}}
			>
				{translate(step === 1 ? 'moveRight' : 'moveLeft')}
			</Menu.Item>
		);
	};

	return (
		<>
			<Menu.Sub label={translate('columns')} icon={columnsIcon}>
				{listed.map(({ id, title, hidden = false }) => (
					<Menu.CheckItem
						key={id}
						checked={!hidden}
						// без колонок не осталось бы и меню, чтобы их вернуть
						disabled={!hidden && isLast}
						onCheckedChange={(isVisible) => {
							onVisibleToggle(id, isVisible);
						}}
					>
						{title ?? id}
					</Menu.CheckItem>
				))}
			</Menu.Sub>
			<Menu.Sub label={translate('columnPlace')} icon={setColumnPositionIcon}>
				<Menu.Item
					icon={pinned ? unlockIcon : lockIcon}
					onSelect={() => {
						onPinnedChange(!pinned);
					}}
				>
					{translate(pinned ? 'unpin' : 'pin')}
				</Menu.Item>
				{renderMove(-1)}
				{renderMove(1)}
			</Menu.Sub>
		</>
	);
}
