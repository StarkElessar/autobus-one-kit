import styles from './editor.module.scss';

import type { ReactNode } from 'react';

import { DropDownButton, type DropDownButtonProps } from '#components/drop-down-button';
import { Menu } from '#components/menu';

export interface EditorValueItem {
	/** `null`: значение снимается. */
	value: string | null;
	label: string;
	/** Название шрифта показано этим же шрифтом. */
	fontFamily?: string;
}

interface EditorValueToolProps extends Omit<DropDownButtonProps, 'items' | 'value' | 'onSelect'> {
	items: readonly EditorValueItem[];
	/** Значение под курсором. */
	value: string | null;
	/** Что написано на кнопке. */
	children: ReactNode;
	onSelect: (value: string | null) => void;
}

/** Кнопка со списком: на ней написано то, что стоит под курсором. */
export function EditorValueTool({
	items,
	value,
	children,
	onSelect,
	...buttonProps
}: EditorValueToolProps) {
	return (
		<DropDownButton
			{...buttonProps}
			keepsFocus
			className={styles.valueTool}
			items={items.map((item) => (
				<Menu.Item
					key={item.label}
					current={item.value === value}
					onSelect={() => {
						onSelect(item.value);
					}}
				>
					<span style={{ fontFamily: item.fontFamily }}>{item.label}</span>
				</Menu.Item>
			))}
		>
			<span className={styles.toolValue}>{children}</span>
		</DropDownButton>
	);
}
