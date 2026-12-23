import { type MouseEvent, useCallback, useId, useRef, useState } from 'react';

import { Button, type ButtonProps } from '#components/button';
import { Icon } from '#components/icon';
import { caretAltDownIcon } from '#icons';
import { type MenuItems, MenuPopup } from '#internal';
import { useMergedRef } from '#internal/use-merged-ref';

/** Всё, что принимает `Button`, кроме `as`. */
export interface DropDownButtonProps extends Omit<ButtonProps, 'as'> {
	/** Пункты `Menu.Item`. Функция вызывается, пока меню открыто. */
	items: MenuItems;
	/**
	 * Нажатие пальцем не уводит фокус из поля, в котором печатают: клавиатура телефона остаётся на экране.
	 * Открытое мышью и с клавиатуры меню фокус берёт: по нему ходят стрелки.
	 */
	keepsFocus?: boolean | undefined;
}

/** Кнопка, по которой открывается меню. */
export function DropDownButton({
	items,
	id: ownId,
	disabled = false,
	keepsFocus = false,
	onClick,
	onKeyDown,
	onMouseDown,
	onPointerDown,
	children,
	ref,
	...rest
}: DropDownButtonProps) {
	const autoId = useId();
	const id = ownId ?? autoId;
	const buttonRef = useRef<HTMLButtonElement>(null);
	const mergedRef = useMergedRef(buttonRef, ref);
	/** Чем открыли: с клавиатуры сразу выделен первый пункт. */
	const [openedBy, setOpenedBy] = useState<'mouse' | 'touch' | 'keyboard' | null>(null);
	const isTouchRef = useRef(false);

	const close = useCallback(
		() => {
			setOpenedBy(null);
		},
		[]
	);
	const getOrigin = useCallback(() => buttonRef.current, []);

	// иначе меню открылось бы само, когда кнопка снова станет доступна
	if (disabled && openedBy) {
		setOpenedBy(null);
	}

	return (
		<>
			<Button
				{...rest}
				ref={mergedRef}
				id={id}
				disabled={disabled}
				aria-haspopup='menu'
				aria-expanded={openedBy !== null}
				onPointerDown={(event) => {
					onPointerDown?.(event);
					isTouchRef.current = event.pointerType === 'touch';
				}}
				onMouseDown={(event) => {
					onMouseDown?.(event);

					if (keepsFocus) {
						event.preventDefault();
					}
				}}
				onClick={(event: MouseEvent<HTMLButtonElement>) => {
					onClick?.(event);

					if (!event.defaultPrevented) {
						// у клика с клавиатуры нет нажатий мыши
						setOpenedBy(openedBy ? null : event.detail === 0 ? 'keyboard' : isTouchRef.current ? 'touch' : 'mouse');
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
					keepsFocus={keepsFocus && openedBy === 'touch'}
					aria-labelledby={id}
					items={items}
					onClose={close}
				/>
			)}
		</>
	);
}
