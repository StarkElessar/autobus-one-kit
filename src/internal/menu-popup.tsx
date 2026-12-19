import styles from './menu-popup.module.scss';

import cn from 'classnames';
import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { MenuContext, type OpenedSub } from './menu-context';
import { Popup, type PopupCloseReason } from './popup';
import type { PopoverAnchor } from './use-popover';

/** Функция вызывается, пока меню открыто: пункты могут зависеть от того, по чему кликнули. */
export type MenuItems = ReactNode | (() => ReactNode);

interface MenuPopupProps {
	anchor: PopoverAnchor;
	/** Элемент страницы, к которому относится меню. Когда его прокрутили, меню закрывается. */
	getOrigin: () => Element | null;
	/** Меню открыли с клавиатуры: сразу выделить первый пункт. */
	focusFirst: boolean;
	onClose: () => void;
	items: MenuItems;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
}

const menuSelector = '[role="menu"]';

/** Пункты самого меню, без вложенных. */
const getItems = (menu: Element) => [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
	.filter((item) => item.closest(menuSelector) === menu);

/** Открыто одно меню: пауза даёт дойти до него по диагонали, через соседние пункты. */
const switchDelay = 300;
const openDelay = 100;

interface MenuListProps {
	/** Куда поставить фокус, когда меню открылось. */
	focus: 'first' | 'menu' | 'none';
	items: MenuItems;
	/** Фокус перешёл в меню из этого элемента. */
	onFocus?: ((previous: Element | null) => void) | undefined;
	/** Стрелка влево во вложенном меню. */
	onBack?: (() => void) | undefined;
	/** Мышь над этим меню или над вложенным в него. */
	onHover?: (() => void) | undefined;
	/** Закрывает всё меню. */
	close: () => void;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
}

/** Отрисован, когда панель уже на экране, поэтому сразу принимает фокус. */
function MenuList({
	focus,
	items,
	onFocus,
	onBack,
	onHover,
	close,
	...rest
}: MenuListProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [sub, setSub] = useState<OpenedSub | null>(null);
	/** Чьё меню должно быть открыто, когда пройдёт пауза. */
	const wantedRef = useRef<string | null>(null);
	const timerRef = useRef(0);

	useEffect(() => {
		const menu = ref.current;

		if (menu && focus !== 'none' && !menu.contains(document.activeElement)) {
			onFocus?.(document.activeElement);
			(focus === 'first' && getItems(menu)[0] || menu).focus({ preventScroll: true });
		}
	}, [focus, onFocus]);

	useEffect(() => {
		const menu = ref.current;

		if (!menu) {
			return;
		}

		// выделенный пункт исчез вместе с фокусом, а стрелки слушает меню
		const observer = new MutationObserver((records) => {
			const isOwn = records.some(({ target }) => (target as Element).closest(menuSelector) === menu);

			if (isOwn && document.activeElement === document.body) {
				menu.focus({ preventScroll: true });
			}
		});

		observer.observe(menu, { childList: true, subtree: true });

		return () => {
			observer.disconnect();
			window.clearTimeout(timerRef.current);
		};
	}, []);

	const change = (id: string | null, focusFirst = false) => {
		window.clearTimeout(timerRef.current);
		wantedRef.current = id;
		setSub((previous) => id === null ? null : { id, focusFirst, key: (previous?.key ?? 0) + 1 });
	};

	const hover = (id: string | null) => {
		if (wantedRef.current === id) {
			return;
		}

		window.clearTimeout(timerRef.current);
		wantedRef.current = id;

		if (sub?.id !== id) {
			timerRef.current = window.setTimeout(() => {
				change(id);
			}, sub ? switchDelay : openDelay);
		}
	};

	const moveFocus = (event: KeyboardEvent<HTMLElement>) => {
		const menu = event.currentTarget;
		const target = event.target as HTMLElement;

		// нажатие пришло из вложенного меню, там его уже обработали
		if (target.closest(menuSelector) !== menu || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}

		if (event.key === 'ArrowLeft' && onBack) {
			event.preventDefault();
			onBack();

			return;
		}

		const items = getItems(menu);
		const index = items.indexOf(target);
		const next = {
			ArrowDown: (index + 1) % items.length,
			ArrowUp: (index <= 0 ? items.length : index) - 1,
			Home: 0,
			End: items.length - 1
		}[event.key];

		if (next !== undefined) {
			event.preventDefault();
			change(null);
			items[next]?.focus();
		}
	};

	return (
		<div
			{...rest}
			ref={ref}
			role='menu'
			tabIndex={-1}
			className={styles.menu}
			onKeyDown={moveFocus}
			onPointerMove={onHover}
			// правая кнопка по меню не открывает ещё и меню браузера
			onContextMenu={(event) => {
				event.preventDefault();
			}}
		>
			<MenuContext
				value={{
					close,
					sub,
					openSub: change,
					closeSub: () => {
						change(null);
					},
					hover
				}}
			>
				{typeof items === 'function' ? items() : items}
			</MenuContext>
		</div>
	);
}

interface SubMenuPopupProps extends Omit<MenuListProps, 'focus' | 'onFocus'> {
	anchor: PopoverAnchor;
	focusFirst: boolean;
	onClose: (reason: PopupCloseReason) => void;
}

/** Вложенное меню справа от своего пункта. Лежит внутри родительского, поэтому клик в нём родителя не закрывает. */
export function SubMenuPopup({
	anchor,
	focusFirst,
	onClose,
	...rest
}: SubMenuPopupProps) {
	return (
		<Popup
			anchor={anchor}
			placement='right-start'
			look='menu'
			className={styles.popup}
			onClose={onClose}
		>
			<MenuList {...rest} focus={focusFirst ? 'first' : 'none'}/>
		</Popup>
	);
}

/** Меню у кнопки или у точки, открыто, пока отрисовано. */
export function MenuPopup({
	anchor,
	getOrigin,
	focusFirst,
	onClose,
	...rest
}: MenuPopupProps) {
	const previousRef = useRef<Element | null>(null);
	const [onFocus] = useState(() => (previous: Element | null) => {
		previousRef.current = previous;
	});

	// клик мимо потом сам поставит фокус туда, куда кликнули, а Tab пойдёт дальше от прежнего места
	const close = () => {
		if (previousRef.current instanceof HTMLElement) {
			previousRef.current.focus({ preventScroll: true });
		}

		onClose();
	};

	const closeRef = useRef(close);

	useLayoutEffect(() => {
		closeRef.current = close;
	});

	useEffect(() => {
		const handleScroll = ({ target }: Event) => {
			const origin = getOrigin();

			if (origin && (target as Node).contains(origin)) {
				closeRef.current();
			}
		};

		// события прокрутки не всплывают
		document.addEventListener('scroll', handleScroll, { capture: true });

		return () => {
			document.removeEventListener('scroll', handleScroll, { capture: true });
		};
	}, [getOrigin]);

	return (
		<Popup
			anchor={anchor}
			look='menu'
			className={cn(styles.popup, styles.root)}
			onClose={close}
		>
			<MenuList
				{...rest}
				focus={focusFirst ? 'first' : 'menu'}
				onFocus={onFocus}
				close={close}
			/>
		</Popup>
	);
}
