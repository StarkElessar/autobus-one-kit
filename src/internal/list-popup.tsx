import styles from './list-popup.module.scss';

import type { ReactNode, RefObject } from 'react';

import type { ListEntry, ListId } from './list';
import { ListBox } from './list-box';
import { Popup, PopupCloseReason } from './popup';
import type { List } from './use-list';

interface ListPopupProps<T> {
	/** Рамка поля: список занимает всю её ширину. */
	anchor: RefObject<HTMLElement | null>;
	list: List<T>;
	selected: ReadonlySet<ListId>;
	multiple?: boolean | undefined;
	/** Вместо пунктов, когда их нет. */
	empty: ReactNode;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
	renderItem?: ((item: T) => ReactNode) | undefined;
	renderGroup?: ((group: string) => ReactNode) | undefined;
	onSelect: (entry: ListEntry<T>) => void;
	/** Ушли с поля: Tab или клик мимо. */
	onLeave: () => void;
	/** Esc, окно поверх, другая вкладка. */
	onCancel: () => void;
}

/** Список под полем, открыт, пока отрисован. */
export function ListPopup<T>({
	anchor,
	multiple = false,
	renderItem,
	renderGroup,
	onLeave,
	onCancel,
	...rest
}: ListPopupProps<T>) {
	return (
		<Popup
			anchor={anchor}
			fit='anchor'
			className={styles.popup}
			onClose={(reason) => {
				(reason === PopupCloseReason.Tab || reason === PopupCloseReason.Outside ? onLeave : onCancel)();
			}}
		>
			<div
				className={styles.content}
				// нажатие мимо пунктов тоже не забирает фокус у поля
				onMouseDown={(event) => {
					event.preventDefault();
				}}
			>
				<ListBox
					{...rest}
					multiple={multiple}
					tall={multiple}
					renderEntry={({ item, text }) => item !== null && renderItem ? renderItem(item) : text}
					renderGroup={renderGroup}
				/>
			</div>
		</Popup>
	);
}
