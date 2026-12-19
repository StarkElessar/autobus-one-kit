import { type RefObject, useEffect, useRef, useState } from 'react';

import { useCloseWhenDisabled } from './use-close-when-disabled';

interface DropDownOptions {
	/** Поле, у которого стоит список. */
	controlRef: RefObject<HTMLElement | null>;
	readOnly: boolean;
	onOpenChange: ((open: boolean) => void) | undefined;
}

/** Открыт ли список. `open` и `close` отвечают, изменилось ли что-то: уход с поля приходит и от клика мимо, и от потери фокуса. */
export function useDropDown({ controlRef, readOnly, onOpenChange }: DropDownOptions) {
	const [isOpen, setIsOpen] = useState(false);
	/** Состояние видно только после перерисовки, а два события бывают до неё. */
	const isOpenRef = useRef(false);

	const change = (next: boolean): boolean => {
		if (isOpenRef.current === next || next && readOnly) {
			return false;
		}

		isOpenRef.current = next;
		setIsOpen(next);
		onOpenChange?.(next);

		return true;
	};

	const close = () => change(false);

	useCloseWhenDisabled(controlRef, isOpen, close);

	useEffect(() => {
		if (readOnly) {
			close();
		}
	});

	return {
		isOpen,
		open: () => change(true),
		close,
		/** Поле потеряло фокус. `leave` это уход человека: он может и выбрать. */
		handleBlur: (control: HTMLElement, leave: () => void) => {
			// переключились в другое окно: поле остаётся активным
			if (document.activeElement === control) {
				return;
			}

			// поле спрятали вместе со вкладкой, человек с него не уходил
			(control.checkVisibility() ? leave : close)();
		}
	};
}
