import styles from './main-menu.module.scss';

import cn from 'classnames';
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';

import { ScrollStrip } from '#internal';
import { MenuContext, MenuFocus, type OpenedSub } from '#internal/menu-context';
import { getItems, getMenu } from '#internal/menu-items';

/** Мышь могла зайти на полосу по пути, а выйти из меню случайно. */
const hoverDelay = 200;

export interface MainMenuProps {
	/** `Menu.Item` и `Menu.Sub`. */
	children: ReactNode;
	/** Пункты справа. Остаются на виду, когда остальные прокручиваются. */
	end?: ReactNode;
	className?: string | undefined;
	'aria-label'?: string | undefined;
}

/** Полоса меню наверху страницы. Место на странице и слой задаёт раскладка приложения через `className`. */
export function MainMenu({
	children,
	end,
	className,
	'aria-label': ariaLabel
}: MainMenuProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [sub, setSub] = useState<OpenedSub | null>(null);
	const [hasFocus, setHasFocus] = useState(false);
	/** Чьё меню должно быть открыто, когда пройдёт пауза. */
	const wantedRef = useRef<string | null>(null);
	const timerRef = useRef(0);
	/** Где был фокус до того, как в меню кликнули. */
	const previousRef = useRef<HTMLElement | null>(null);
	/** Пункт полосы, на который вернётся Tab. Место нужно, если сам пункт исчезнет. */
	const lastItemRef = useRef<{ item: HTMLElement; index: number } | null>(null);
	const hadFocusRef = useRef(false);

	const isActive = () => ref.current?.contains(document.activeElement) ?? false;

	const change = (id: string | null, focus: MenuFocus = MenuFocus.None) => {
		window.clearTimeout(timerRef.current);
		wantedRef.current = id;
		setSub((previous) => id === null ? null : { id, focus, key: (previous?.key ?? 0) + 1 });
	};

	const leave = (item: HTMLElement | null) => {
		// фокус на странице: там ему и оставаться
		if (isActive()) {
			(previousRef.current?.isConnected ? previousRef.current : item)?.focus({ preventScroll: true });
		}

		change(null);
	};

	const getOpenedItem = () => sub && document.getElementById(sub.id);

	const hover = (id: string | null) => {
		if (wantedRef.current === id) {
			return;
		}

		window.clearTimeout(timerRef.current);
		wantedRef.current = id;

		if ((sub?.id ?? null) === id) {
			return;
		}

		if (sub && id !== null) {
			change(id);

			return;
		}

		timerRef.current = window.setTimeout(
			() => {
				if (id === null && document.activeElement?.closest('[role="menu"]')) {
					leave(getOpenedItem());
				}
				else {
					change(id);
				}
			},
			hoverDelay
		);
	};

	const focusItem = (item: HTMLElement | undefined, subFocus: MenuFocus) => {
		item?.focus();

		if (sub && item?.ariaHasPopup) {
			change(item.id, subFocus);
		}
		else {
			change(null);
		}
	};

	const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
		const bar = event.currentTarget;
		const target = event.target as HTMLElement;

		// нажатие пришло из открытого меню, там его уже обработали
		if (getMenu(target) !== bar || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}

		const items = getItems(bar);
		const index = items.indexOf(target);
		const next = {
			ArrowLeft: (index <= 0 ? items.length : index) - 1,
			ArrowRight: (index + 1) % items.length,
			Home: 0,
			End: items.length - 1
		}[event.key];

		if (next !== undefined) {
			event.preventDefault();
			focusItem(items[next], MenuFocus.None);
		}
	};

	useEffect(
		() => {
			const bar = ref.current;

			if (!bar) {
				return;
			}

			// пункт исчез вместе с фокусом, браузер об этом не сообщает: полоса считала бы, что фокус ещё в ней, и Tab обходил бы её
			const observer = new MutationObserver((records) => {
				// за пунктами открытого меню следит оно само
				const isOwn = records.some(({ target }) => getMenu(target as Element) === bar);

				if (isOwn && hadFocusRef.current && document.activeElement === document.body) {
					bar.focus({ preventScroll: true });
				}
			});

			observer.observe(bar, { childList: true, subtree: true });

			return () => {
				observer.disconnect();
			};
		},
		[]
	);

	return (
		<div
			ref={ref}
			role='menubar'
			aria-label={ariaLabel}
			// Tab заходит на полосу, а она передаёт фокус пункту. Пока он внутри, Shift+Tab ведёт мимо неё
			tabIndex={hasFocus ? -1 : 0}
			data-passive={!hasFocus || undefined}
			className={cn(styles.root, className)}
			onFocus={({ target, currentTarget }) => {
				const items = getItems(currentTarget);

				hadFocusRef.current = true;
				setHasFocus(true);

				if (target === currentTarget) {
					const { item, index = 0 } = lastItemRef.current ?? {};

					(item?.isConnected ? item : items[Math.min(index, items.length - 1)])?.focus();
				}
				else if (getMenu(target) === currentTarget) {
					lastItemRef.current = { item: target, index: items.indexOf(target) };
				}
			}}
			onBlur={({ relatedTarget, currentTarget }) => {
				if (!currentTarget.contains(relatedTarget)) {
					hadFocusRef.current = false;
					setHasFocus(false);
					previousRef.current = null;
				}
			}}
			onPointerDownCapture={({ target }) => {
				// нажатие мимо пунктов фокус сюда не приведёт
				if (!isActive() && (target as Element).closest('[role="menuitem"]')) {
					previousRef.current = document.activeElement === document.body ? null : document.activeElement as HTMLElement | null;
				}
			}}
			onMouseDown={(event) => {
				// клик мимо пунктов фокус не забирает
				if (!(event.target as Element).closest('[role="menuitem"]')) {
					event.preventDefault();
				}
			}}
			onPointerMove={({ target, pointerType }) => {
				// пустое место полосы: из меню сюда тоже ушли
				if (pointerType !== 'touch' && !(target as Element).closest('[role="menuitem"], [popover]')) {
					hover(null);
				}
			}}
			onPointerLeave={({ pointerType }) => {
				if (pointerType !== 'touch') {
					hover(null);
				}
			}}
			onKeyDown={moveFocus}
		>
			<MenuContext
				value={{
					close: () => {
						leave(getOpenedItem());
					},
					sub,
					openSub: change,
					closeSub: () => {
						change(null);
					},
					leaveSub: leave,
					hover,
					isBar: true,
					moveBar: (step: 1 | -1) => {
						const items = ref.current ? getItems(ref.current) : [];
						const index = items.findIndex(({ id }) => id !== '' && id === sub?.id);

						focusItem(items[(index + step + items.length) % items.length], MenuFocus.First);
					}
				}}
			>
				<ScrollStrip className={styles.strip}>{children}</ScrollStrip>
				{end !== undefined && <div className={styles.end}>{end}</div>}
			</MenuContext>
		</div>
	);
}
