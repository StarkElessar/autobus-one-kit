import styles from './menu.module.scss';

import cn from 'classnames';
import { type PointerEvent, type ReactNode, useContext, useEffect, useId, useRef } from 'react';

import { Icon } from '#components/icon';
import { chevronRightIcon, type IconDefinition } from '#icons';
import { PopupCloseReason, SubMenuPopup } from '#internal';
import { MenuContext } from '#internal/menu-context';

export interface MenuItemProps {
	icon?: IconDefinition | undefined;
	/** Пункт виден, но выбрать его нельзя. */
	disabled?: boolean | undefined;
	/** Срабатывает после закрытия меню, поэтому может открыть окно или перевести фокус. */
	onSelect?: (() => void) | undefined;
	/** Пункт становится ссылкой: её открывают и в новой вкладке. */
	href?: string | undefined;
	target?: string | undefined;
	className?: string | undefined;
	children: ReactNode;
}

const useMenu = (name: string) => {
	const menu = useContext(MenuContext);

	if (!menu) {
		throw new Error(`${name} работает только внутри меню: в items у DropDownButton или ContextMenu`);
	}

	return menu;
};

/** Подсветка это фокус, одна на мышь и клавиатуру. */
const focusItem = ({ currentTarget }: PointerEvent<HTMLElement>) => {
	if (currentTarget.ariaDisabled !== 'true' && document.activeElement !== currentTarget) {
		currentTarget.focus({ preventScroll: true });
	}
};

const blurItem = ({ currentTarget }: PointerEvent<HTMLElement>) => {
	currentTarget.closest<HTMLElement>('[role="menu"]')?.focus({ preventScroll: true });
};

function MenuItem({
	icon,
	disabled = false,
	onSelect,
	href,
	target,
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
			className={cn(styles.item, className)}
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
				menu.hover(null);
				focusItem(event);
			}}
			onPointerLeave={blurItem}
		>
			{icon && <Icon icon={icon}/>}
			{children}
		</Tag>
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
	const isOpen = menu.sub?.id === id;
	const opened = !disabled && isOpen ? menu.sub : null;

	// иначе меню открылось бы само, когда пункт снова станет доступен
	useEffect(() => {
		if (disabled && isOpen) {
			menu.closeSub();
		}
	});

	const back = () => {
		ref.current?.focus({ preventScroll: true });
		menu.closeSub();
	};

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
				className={styles.item}
				onClick={({ detail }) => {
					// у клика с клавиатуры нет нажатий мыши
					menu.openSub(id, detail === 0);
				}}
				onKeyDown={(event) => {
					if (event.key === 'Enter' && event.repeat) {
						event.preventDefault();
					}

					if (event.key === 'ArrowRight') {
						event.preventDefault();
						menu.openSub(id, true);
					}
				}}
				onPointerMove={(event) => {
					menu.hover(id);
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
				<Icon icon={chevronRightIcon} className={styles.arrow}/>
			</button>
			{opened && (
				<SubMenuPopup
					key={opened.key}
					anchor={ref}
					focusFirst={opened.focusFirst}
					aria-labelledby={id}
					items={children}
					close={menu.close}
					onBack={back}
					onHover={() => {
						menu.hover(id);
					}}
					onClose={(reason) => {
						// остальные причины закрывают и всё меню, фокус вернёт оно
						if (reason === PopupCloseReason.Escape) {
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

/** Пункты меню. Само меню открывают `DropDownButton` и `ContextMenu`. */
export const Menu = {
	Item: MenuItem,
	Sub: MenuSub,
	Separator: MenuSeparator
};
