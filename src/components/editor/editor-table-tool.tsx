import { useRef, useState } from 'react';

import { Button, type ButtonProps } from '#components/button';
import { DropDownButton } from '#components/drop-down-button';
import { Icon } from '#components/icon';
import { Menu } from '#components/menu';
import {
	caretAltDownIcon,
	type IconDefinition,
	tableColumnDeleteIcon,
	tableColumnInsertLeftIcon,
	tableColumnInsertRightIcon,
	tableDeleteIcon,
	tableRowDeleteIcon,
	tableRowInsertAboveIcon,
	tableRowInsertBelowIcon
} from '#icons';
import { Popup } from '#internal';
import { useTranslate } from '#internal/kit-context';

import { deleteTable } from './dom/delete-table';
import { deleteTableColumn } from './dom/delete-table-column';
import { deleteTableRow } from './dom/delete-table-row';
import { insertTable } from './dom/insert-table';
import { insertTableColumn } from './dom/insert-table-column';
import { insertTableRow } from './dom/insert-table-row';
import { EditorTableGrid } from './editor-table-grid';
import type { EditorMessageKey } from './editor-tools';
import type { EditorCommand } from './use-editor-commands';

interface EditorTableToolProps extends Omit<ButtonProps, 'as' | 'ref'> {
	/** Курсор стоит в таблице: вместо новой правят эту. */
	isInTable: boolean;
	isOpen: boolean;
	onCommand: (command: EditorCommand) => void;
	onClose: () => void;
}

interface TableAction {
	message: EditorMessageKey;
	icon: IconDefinition;
	command: EditorCommand;
}

const actions: readonly TableAction[] = [
	{
		message: 'editorRowAbove',
		icon: tableRowInsertAboveIcon,
		command: (root, range) => {
			insertTableRow(root, range, 'above');
		}
	},
	{
		message: 'editorRowBelow',
		icon: tableRowInsertBelowIcon,
		command: (root, range) => {
			insertTableRow(root, range, 'below');
		}
	},
	{
		message: 'editorColumnLeft',
		icon: tableColumnInsertLeftIcon,
		command: (root, range) => {
			insertTableColumn(root, range, 'left');
		}
	},
	{
		message: 'editorColumnRight',
		icon: tableColumnInsertRightIcon,
		command: (root, range) => {
			insertTableColumn(root, range, 'right');
		}
	},
	{ message: 'editorDeleteRow', icon: tableRowDeleteIcon, command: deleteTableRow },
	{ message: 'editorDeleteColumn', icon: tableColumnDeleteIcon, command: deleteTableColumn },
	{ message: 'editorDeleteTable', icon: tableDeleteIcon, command: deleteTable }
];

/** Кнопка таблицы: вне таблицы сетка с размером новой, внутри меню строк и столбцов. */
export function EditorTableTool({
	isInTable,
	isOpen,
	onCommand,
	onClose,
	onClick,
	...buttonProps
}: EditorTableToolProps) {
	const translate = useTranslate();
	const buttonRef = useRef<HTMLButtonElement>(null);
	const [isTouch, setIsTouch] = useState(false);

	if (isInTable) {
		return (
			<DropDownButton
				{...buttonProps}
				keepsFocus
				items={actions.map(({ message, icon, command }) => (
					<Menu.Item
						key={message}
						icon={icon}
						onSelect={() => {
							onCommand(command);
						}}
					>
						{translate(message)}
					</Menu.Item>
				))}
			/>
		);
	}

	return (
		<>
			<Button
				ref={buttonRef}
				aria-haspopup='dialog'
				aria-expanded={isOpen}
				{...buttonProps}
				onPointerDown={({ pointerType }) => {
					setIsTouch(pointerType === 'touch');
				}}
				onKeyDown={() => {
					setIsTouch(false);
				}}
				onClick={onClick}
			>
				<Icon icon={caretAltDownIcon}/>
			</Button>
			{isOpen && (
				<Popup anchor={buttonRef} look='menu' isTabInside onClose={onClose}>
					<EditorTableGrid
						keepsFocus={isTouch}
						onSelect={(columns, rows) => {
							onCommand((root, range) => {
								insertTable(root, range, columns, rows);
							});
							onClose();
						}}
					/>
				</Popup>
			)}
		</>
	);
}
