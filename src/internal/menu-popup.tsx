import styles from './menu-popup.module.scss';

import cn from 'classnames';
import { type KeyboardEvent, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { MenuContext, MenuFocus, type OpenedSub } from './menu-context';
import { getItems, getMenu, isPassive } from './menu-items';
import { Popup, PopupCloseReason } from './popup';
import type { PopoverAnchor } from './use-popover';

/** Функция вызывается, пока меню открыто: пункты могут зависеть от того, по чему кликнули. */
export type MenuItems = ReactNode | (() => ReactNode);

interface MenuPopupProps {
	anchor: PopoverAnchor;
	/** Элемент страницы, к которому относится меню. Когда его прокрутили, меню закрывается. */
	getOrigin: () => Element | null;
	/** Меню открыли с клавиатуры: сразу выделить первый пункт. */
	focusFirst: boolean;
	/** Фокус остаётся на странице, пока его не переведут в меню с клавиатуры. */
	keepsFocus?: boolean | undefined;
	onClose: () => void;
	items: MenuItems;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
}

/** Открыто одно меню: пауза даёт дойти до него по диагонали, через соседние пункты. */
const switchDelay = 300;
const openDelay = 100;

interface MenuListProps {
	focus: MenuFocus;
	items: MenuItems;
	/** Фокус перешёл в меню из этого элемента. */
	onFocus?: ((previous: Element | null) => void) | undefined;
	/** Стрелка влево во вложенном меню. */
	onBack?: (() => void) | undefined;
	/** Мышь над этим меню или над вложенным в него. */
	onHover?: (() => void) | undefined;
	/** Нажатие на пункт не уводит фокус со страницы. */
	keepsFocus?: boolean | undefined;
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
	keepsFocus = false,
	close,
	...rest
}: MenuListProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [sub, setSub] = useState<OpenedSub | null>(null);
	/** Чьё меню должно быть открыто, когда пройдёт пауза. */
	const wantedRef = useRef<string | null>(null);
	const timerRef = useRef(0);
	const hadFocusRef = useRef(false);
	const moveBar = useContext(MenuContext)?.moveBar;

	const change = (id: string | null, subFocus: MenuFocus = MenuFocus.None) => {
		window.clearTimeout(timerRef.current);
		wantedRef.current = id;
		setSub((previous) => id === null ? null : { id, focus: subFocus, key: (previous?.key ?? 0) + 1 });
	};

	const moveFocus = (event: KeyboardEvent<HTMLElement>) => {
		const menu = event.currentTarget;
		const target = event.target as HTMLElement;

		// нажатие пришло из вложенного меню, там его уже обработали
		if (getMenu(target) !== menu || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}

		if (event.key === 'ArrowLeft' && onBack) {
			event.preventDefault();
			onBack();

			return;
		}

		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key] as 1 | -1 | undefined;

		// стрелку вправо на пункте с вложенным меню уже обработал он сам
		if (step && moveBar && !event.defaultPrevented) {
			event.preventDefault();
			moveBar(step);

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

	useEffect(
		() => {
			const menu = ref.current;

			if (menu && focus !== MenuFocus.None && !menu.contains(document.activeElement)) {
				const items = getItems(menu);

				onFocus?.(document.activeElement);
				({
					[MenuFocus.First]: items[0],
					[MenuFocus.Last]: items[items.length - 1],
					[MenuFocus.Menu]: menu
				}[focus] ?? menu).focus({ preventScroll: focus !== MenuFocus.Last });
			}
		},
		[focus, onFocus]
	);

	useEffect(
		() => {
			const menu = ref.current;

			if (!menu) {
				return;
			}

			// выделенный пункт исчез вместе с фокусом, а стрелки слушает меню
			const observer = new MutationObserver((records) => {
				const isOwn = records.some(({ target }) => getMenu(target as Element) === menu);

				if (isOwn && hadFocusRef.current && document.activeElement === document.body) {
					menu.focus({ preventScroll: true });
				}
			});

			observer.observe(menu, { childList: true, subtree: true });

			return () => {
				observer.disconnect();
				window.clearTimeout(timerRef.current);
			};
		},
		[]
	);

	return (
		<div
			{...rest}
			ref={ref}
			role='menu'
			tabIndex={-1}
			data-keeps-focus={keepsFocus || undefined}
			className={styles.menu}
			onKeyDown={moveFocus}
			onMouseDown={(event) => {
				if (keepsFocus) {
					event.preventDefault();
				}
			}}
			onFocus={() => {
				hadFocusRef.current = true;
			}}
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
					leaveSub: (item) => {
						// меню открыли наведением: фокус на странице, там ему и оставаться
						if (item && !isPassive(item)) {
							item.focus({ preventScroll: true });
						}

						change(null);
					},
					hover: (id: string | null) => {
						if (wantedRef.current === id) {
							return;
						}

						window.clearTimeout(timerRef.current);
						wantedRef.current = id;

						if (sub?.id !== id) {
							timerRef.current = window.setTimeout(
								() => {
									change(id);
								},
								sub ? switchDelay : openDelay
							);
						}
					},
					moveBar
				}}
			>
				{typeof items === 'function' ? items() : items}
			</MenuContext>
		</div>
	);
}

interface SubMenuPopupProps extends Omit<MenuListProps, 'onFocus'> {
	anchor: PopoverAnchor;
	/** Меню под пунктом полосы, а не сбоку от пункта списка. */
	isUnderBar: boolean;
	onClose: (reason: PopupCloseReason) => void;
}

/** Вложенное меню у своего пункта. Лежит внутри родительского, поэтому клик в нём родителя не закрывает. */
export function SubMenuPopup({
	anchor,
	isUnderBar,
	onClose,
	...rest
}: SubMenuPopupProps) {
	return (
		<Popup
			anchor={anchor}
			placement={isUnderBar ? 'bottom-start' : 'right-start'}
			look='menu'
			className={cn(styles.popup, isUnderBar && styles.underBar)}
			onClose={onClose}
		>
			<MenuList {...rest}/>
		</Popup>
	);
}

/** Меню у кнопки или у точки, открыто, пока отрисовано. */
export function MenuPopup({
	anchor,
	getOrigin,
	focusFirst,
	keepsFocus = false,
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

	useEffect(
		() => {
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
		},
		[getOrigin]
	);

	return (
		<Popup
			anchor={anchor}
			look='menu'
			className={cn(styles.popup, styles.root)}
			onClose={(reason) => {
				if (reason === PopupCloseReason.Hidden) {
					onClose();
				}
				else {
					close();
				}
			}}
		>
			<MenuList
				{...rest}
				focus={focusFirst ? MenuFocus.First : keepsFocus ? MenuFocus.None : MenuFocus.Menu}
				keepsFocus={keepsFocus}
				onFocus={onFocus}
				close={close}
			/>
		</Popup>
	);
}
