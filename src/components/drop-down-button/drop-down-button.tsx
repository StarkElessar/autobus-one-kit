import { type MouseEvent, useCallback, useId, useRef, useState } from 'react';

import { Button, type ButtonProps } from '#components/button';
import { Icon } from '#components/icon';
import { caretAltDownIcon } from '#icons';
import { type MenuItems, MenuPopup } from '#internal';

/** Всё, что принимает `Button`, кроме `as`. */
export interface DropDownButtonProps extends Omit<ButtonProps, 'as'> {
	/** Пункты `Menu.Item`. Функция вызывается, пока меню открыто. */
	items: MenuItems;
}

/** Кнопка, по которой открывается меню. */
export function DropDownButton({
	items,
	id: ownId,
	disabled = false,
	onClick,
	onKeyDown,
	children,
	ref,
	...rest
}: DropDownButtonProps) {
	const autoId = useId();
	const id = ownId ?? autoId;
	const buttonRef = useRef<HTMLButtonElement>(null);
	/** Чем открыли: с клавиатуры сразу выделен первый пункт. */
	const [openedBy, setOpenedBy] = useState<'mouse' | 'keyboard' | null>(null);

	const close = useCallback(() => {
		setOpenedBy(null);
	}, []);
	const getOrigin = useCallback(() => buttonRef.current, []);

	// иначе меню открылось бы само, когда кнопка снова станет доступна
	if (disabled && openedBy) {
		setOpenedBy(null);
	}

	return (
		<>
			<Button
				{...rest}
				ref={(button) => {
					buttonRef.current = button;

					if (typeof ref === 'function') {
						return ref(button);
					}

					if (ref) {
						ref.current = button;
					}
				}}
				id={id}
				disabled={disabled}
				aria-haspopup='menu'
				aria-expanded={openedBy !== null}
				onClick={(event: MouseEvent<HTMLButtonElement>) => {
					onClick?.(event);

					if (!event.defaultPrevented) {
						// у клика с клавиатуры нет нажатий мыши
						setOpenedBy(openedBy ? null : event.detail === 0 ? 'keyboard' : 'mouse');
					}
				}}
				onKeyDown={(event) => {
					onKeyDown?.(event);

					if (event.key === 'ArrowDown' && !event.defaultPrevented) {
						event.preventDefault();
						setOpenedBy('keyboard');
					}
				}}
			>
				{children}
				<Icon icon={caretAltDownIcon}/>
			</Button>
			{openedBy && (
				<MenuPopup
					anchor={buttonRef}
					getOrigin={getOrigin}
					focusFirst={openedBy === 'keyboard'}
					aria-labelledby={id}
					items={items}
					onClose={close}
				/>
			)}
		</>
	);
}
