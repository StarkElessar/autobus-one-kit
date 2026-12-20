import styles from './rows.module.scss';

import { Children, Fragment, isValidElement, type ReactNode, useEffect, useState } from 'react';

import { MenuPopup } from '#internal';

import type { RowKey } from '../table/column';
import type { GridFeature } from '../table/feature';

export interface GridRowMenuOptions<T> {
	getRowKey: (row: T) => RowKey;
	/** Пункты `Menu.Item`. Вызывается, пока меню открыто. Нет пунктов: остаётся меню браузера. */
	items: (row: T) => ReactNode;
	'aria-label'?: string | undefined;
}

interface OpenedMenu<T> {
	row: T;
	anchor: { x: number; y: number };
	getOrigin: () => Element;
	focusFirst: boolean;
}

/** Пункты бывают и внутри `<>…</>`. */
const hasItems = (items: ReactNode): boolean => Children.toArray(items).some(
	(item) => !isValidElement<{ children?: ReactNode }>(item) || item.type !== Fragment || hasItems(item.props.children)
);

/** Строка, по которой открыли меню, пропала: закрывает его совсем, чтобы оно не вернулось вместе с ней. */
function CloseMenu({ onClose }: { onClose: () => void }) {
	useEffect(onClose);

	return null;
}

/** Меню строки по правой кнопке: пока оно открыто, строка выделена. */
export function useGridRowMenu<T>({
	getRowKey,
	items,
	'aria-label': ariaLabel
}: GridRowMenuOptions<T>): GridFeature<T> {
	const [opened, setOpened] = useState<OpenedMenu<T> | null>(null);

	return {
		getRowAttributes: (row) => opened && getRowKey(row) === getRowKey(opened.row)
			? {
				'className': styles.selected,
				'data-menu': true
			}
			: undefined,
		onRowContextMenu: (row, _column, event) => {
			const target = event.target as Element;

			// новой строки у страницы ещё нет
			if (target.closest('tr[data-new]') || !hasItems(items(row))) {
				return;
			}

			event.preventDefault();

			setOpened({
				row,
				anchor: { x: event.clientX, y: event.clientY },
				getOrigin: () => target,
				// у события с клавиатуры нет типа указателя
				focusFirst: (event.nativeEvent as PointerEvent).pointerType === ''
			});
		},
		renderTop: (_columns, rows) => {
			if (!opened) {
				return null;
			}

			const key = getRowKey(opened.row);
			const row = rows.find((item) => getRowKey(item) === key);
			const close = () => {
				setOpened(null);
			};

			if (row === undefined) {
				return <CloseMenu onClose={close}/>;
			}

			return (
				<MenuPopup
					anchor={opened.anchor}
					getOrigin={opened.getOrigin}
					focusFirst={opened.focusFirst}
					aria-label={ariaLabel}
					items={() => items(row)}
					onClose={close}
				/>
			);
		}
	};
}
