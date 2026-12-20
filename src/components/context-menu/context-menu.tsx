import styles from './context-menu.module.scss';

import { type MouseEvent, type ReactNode, useCallback, useRef, useState } from 'react';

import { type MenuItems, MenuPopup } from '#internal';

export interface ContextMenuProps {
	/** Пункты `Menu.Item`. Функция вызывается, пока меню открыто. */
	items: MenuItems;
	/** Меню сейчас откроется. `event.target` говорит, по чему кликнули, `event.preventDefault()` не даёт открыть. */
	onOpen?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
	'aria-label'?: string | undefined;
	/** Область, в которой работает правая кнопка. */
	children: ReactNode;
}

interface OpenedMenu {
	anchor: { x: number; y: number };
	getOrigin: () => Element;
	focusFirst: boolean;
}

/** Ближайшее окно или панель: то, что открыто поверх страницы, лежит внутри области только в разметке. */
const getOverlay = (element: Element) => element.closest('dialog, [popover]');

/** Меню по правой кнопке. Сама область в раскладке не участвует. */
export function ContextMenu({
	items,
	onOpen,
	'aria-label': ariaLabel,
	children
}: ContextMenuProps) {
	const isKeyboardRef = useRef(false);
	const [opened, setOpened] = useState<OpenedMenu | null>(null);

	const close = useCallback(
		() => {
			setOpened(null);
		},
		[]
	);

	return (
		<>
			<div
				className={styles.area}
				onKeyDown={({ key, shiftKey }) => {
					isKeyboardRef.current = key === 'ContextMenu' || (key === 'F10' && shiftKey);
				}}
				onPointerDown={() => {
					isKeyboardRef.current = false;
				}}
				onContextMenu={(event) => {
					const target = event.target as Element;

					if (
						event.defaultPrevented
						|| !event.currentTarget.contains(target)
						|| getOverlay(target) !== getOverlay(event.currentTarget)
					) {
						return;
					}

					onOpen?.(event);

					if (!event.isDefaultPrevented()) {
						event.preventDefault();
						setOpened({
							anchor: { x: event.clientX, y: event.clientY },
							getOrigin: () => target,
							focusFirst: isKeyboardRef.current
						});
					}
				}}
			>
				{children}
			</div>
			{opened && <MenuPopup {...opened} aria-label={ariaLabel} items={items} onClose={close}/>}
		</>
	);
}
