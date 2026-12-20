import styles from './menu.module.scss';

import cn from 'classnames';
import { type PointerEvent, type ReactNode, type SyntheticEvent, useContext, useEffect, useId, useRef } from 'react';

import { Icon } from '#components/icon';
import { chevronRightIcon, type IconDefinition } from '#icons';
import { CheckBase, PopupCloseReason, SubMenuPopup } from '#internal';
import { MenuContext, MenuFocus } from '#internal/menu-context';
import { getMenu, isPassive } from '#internal/menu-items';

export interface MenuItemProps {
	icon?: IconDefinition | undefined;
	/** Пункт виден, но выбрать его нельзя. */
	disabled?: boolean | undefined;
	/** Срабатывает после закрытия меню, поэтому может открыть окно или перевести фокус. */
	onSelect?: (() => void) | undefined;
	/** Пункт становится ссылкой: её открывают и в новой вкладке. */
	href?: string | undefined;
	target?: string | undefined;
	/** Открытая сейчас страница или выбранный вариант. Пункт выделен цветом. */
	current?: boolean | undefined;
	className?: string | undefined;
	children: ReactNode;
}

const useMenu = (name: string) => {
	const menu = useContext(MenuContext);

	if (!menu) {
		throw new Error(`${name} работает только внутри меню: в MainMenu и в items у DropDownButton или ContextMenu`);
	}

	return menu;
};

/** Подсветка это фокус, одна на мышь и клавиатуру. */
const focusItem = ({ currentTarget }: PointerEvent<HTMLElement>) => {
	if (currentTarget.ariaDisabled !== 'true' && document.activeElement !== currentTarget && !isPassive(currentTarget)) {
		currentTarget.focus({ preventScroll: true });
	}
};

const blurItem = ({ currentTarget }: PointerEvent<HTMLElement>) => {
	const menu = getMenu(currentTarget);

	// в полосе фокус остаётся на последнем пункте
	if (menu?.role === 'menu' && !isPassive(currentTarget)) {
		menu.focus({ preventScroll: true });
	}
};

function MenuItem({
	icon,
	disabled = false,
	onSelect,
	href,
	target,
	current = false,
	className,
	children
}: MenuItemProps) {
	const menu = useMenu('Menu.Item');

	const select = () => {
		if (!disabled) {
			menu.close();
			onSelect?.();
		}
	};

	const Tag = href === undefined ? 'button' : 'a';

	return (
		<Tag
			{...Tag === 'a'
				? { href: disabled ? undefined : href, target, rel: target === '_blank' ? 'noopener' : undefined }
				: { type: 'button' }}
			role='menuitem'
			tabIndex={-1}
			aria-disabled={disabled || undefined}
			aria-current={current ? Tag === 'a' ? 'page' : 'true' : undefined}
			className={cn(styles.item, menu.isBar ? styles.inBar : styles.inList, className)}
			onClick={select}
			onAuxClick={({ button }) => {
				// средняя кнопка открывает ссылку в новой вкладке, это тоже выбор
				if (button === 1 && Tag === 'a') {
					select();
				}
			}}
			onKeyDown={(event) => {
				// Enter держат с тех пор, как им открыли меню
				if (event.key === 'Enter' && event.repeat) {
					event.preventDefault();
				}

				// на пробел ссылка сама не нажимается
				if (event.key === ' ' && Tag === 'a') {
					event.preventDefault();
					event.currentTarget.click();
				}
			}}
			onPointerMove={(event) => {
				// палец открывает и закрывает меню только касанием
				if (event.pointerType !== 'touch') {
					menu.hover(null);
				}

				focusItem(event);
			}}
			onPointerLeave={blurItem}
		>
			{icon && <Icon icon={icon}/>}
			{children}
		</Tag>
	);
}

export interface MenuCheckItemProps {
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
	/** Пункт виден, но переключить его нельзя. */
	disabled?: boolean | undefined;
	children: ReactNode;
}

/** Пункт с флажком. Меню остаётся открытым, чтобы отметить сразу несколько. */
function MenuCheckItem({
	checked,
	onCheckedChange,
	disabled = false,
	children
}: MenuCheckItemProps) {
	const menu = useMenu('Menu.CheckItem');

	const toggle = ({ currentTarget }: SyntheticEvent) => {
		// вместе с <fieldset> браузер отключает только сам флажок
		if (!disabled && !currentTarget.querySelector('input:disabled')) {
			onCheckedChange(!checked);
		}
	};

	return (
		// не кнопка: внутри неё не может стоять <input>
		<div
			role='menuitemcheckbox'
			tabIndex={-1}
			aria-checked={checked}
			aria-disabled={disabled || undefined}
			className={cn(styles.item, styles.inList)}
			onClick={toggle}
			onKeyDown={(event) => {
				if (event.key === 'Enter' || event.key === ' ') {
					event.preventDefault();

					if (!event.repeat) {
						toggle(event);
					}
				}
			}}
			onPointerMove={(event) => {
				if (event.pointerType !== 'touch') {
					menu.hover(null);
				}

				focusItem(event);
			}}
			onPointerLeave={blurItem}
		>
			<CheckBase type='checkbox' inert readOnly checked={checked}/>
			<span className={styles.label}>{children}</span>
		</div>
	);
}

export interface MenuSubProps {
	label: ReactNode;
	icon?: IconDefinition | undefined;
	/** Пункт виден, но открыть его нельзя. */
	disabled?: boolean | undefined;
	/** Пункты вложенного меню. */
	children: ReactNode;
}

function MenuSub({
	label,
	icon,
	disabled = false,
	children
}: MenuSubProps) {
	const menu = useMenu('Menu.Sub');
	const id = useId();
	const ref = useRef<HTMLButtonElement>(null);
	const isTouchRef = useRef(false);
	const { isBar = false } = menu;
	const isOpen = menu.sub?.id === id;
	const opened = !disabled && isOpen ? menu.sub : null;

	const back = () => {
		menu.leaveSub(ref.current);
	};

	// иначе меню открылось бы само, когда пункт снова станет доступен
	useEffect(() => {
		if (disabled && isOpen) {
			menu.closeSub();
		}
	});

	return (
		<>
			<button
				ref={ref}
				id={id}
				type='button'
				role='menuitem'
				tabIndex={-1}
				aria-disabled={disabled || undefined}
				aria-haspopup='menu'
				aria-expanded={opened !== null}
				className={cn(styles.item, isBar ? styles.inBar : styles.inList)}
				onPointerDown={({ pointerType }) => {
					isTouchRef.current = pointerType === 'touch';
				}}
				onClick={({ detail, currentTarget }) => {
					// Safari по клику кнопку не фокусирует, и стрелки остались бы странице
					if (isBar) {
						currentTarget.focus({ preventScroll: true });
					}

					// у клика с клавиатуры нет нажатий мыши
					if (detail === 0) {
						menu.openSub(id, MenuFocus.First);
					}
					// мышью кликают и тогда, когда меню уже открылось само, а пальцу закрыть его больше нечем
					else if (isBar && isTouchRef.current && opened) {
						back();
					}
					else if (!isBar || !opened) {
						menu.openSub(id, MenuFocus.None);
					}
				}}
				onKeyDown={(event) => {
					if (event.key === 'Enter' && event.repeat) {
						event.preventDefault();
					}

					const focus = isBar
						? { ArrowDown: MenuFocus.First, ArrowUp: MenuFocus.Last }[event.key]
						: { ArrowRight: MenuFocus.First }[event.key];

					if (focus && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
						event.preventDefault();
						menu.openSub(id, focus);
					}
				}}
				onPointerMove={(event) => {
					if (event.pointerType !== 'touch') {
						menu.hover(disabled ? null : id);
					}

					focusItem(event);
				}}
				onPointerLeave={(event) => {
					blurItem(event);

					// открытое остаётся: мышь могла уйти в него
					if (!opened) {
						menu.hover(null);
					}
				}}
			>
				{icon && <Icon icon={icon}/>}
				<span className={styles.label}>{label}</span>
				{!isBar && <Icon icon={chevronRightIcon} className={styles.arrow}/>}
			</button>
			{opened && (
				<SubMenuPopup
					key={opened.key}
					anchor={ref}
					isUnderBar={isBar}
					focus={opened.focus}
					aria-labelledby={id}
					items={children}
					close={menu.close}
					onBack={isBar ? undefined : back}
					onHover={() => {
						menu.hover(id);
					}}
					onClose={(reason) => {
						// остальные причины закрывают и всё меню, фокус вернёт оно. Полоса остаётся, вернуть больше некому
						if (isBar || reason === PopupCloseReason.Escape) {
							back();
						}
						else {
							menu.closeSub();
						}
					}}
				/>
			)}
		</>
	);
}

function MenuSeparator() {
	return <div role='separator' className={styles.separator}/>;
}

/** Пункты меню. Стоят в `MainMenu` или в меню, которое открывают `DropDownButton` и `ContextMenu`. */
export const Menu = {
	Item: MenuItem,
	CheckItem: MenuCheckItem,
	Sub: MenuSub,
	Separator: MenuSeparator
};
