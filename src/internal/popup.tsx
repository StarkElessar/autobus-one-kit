import styles from './popup.module.scss';

import { autoUpdate, computePosition, flip, shift } from '@floating-ui/dom';
import cn from 'classnames';
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { FieldContext } from './field-context';

export const PopupCloseReason = {
	Escape: 'escape',
	/** Клик мимо панели и якоря. */
	Outside: 'outside',
	Tab: 'tab'
} as const;

export type PopupCloseReason = typeof PopupCloseReason[keyof typeof PopupCloseReason];

interface PopupProps {
	/** Под чем стоит панель. Клик по нему панель не закрывает. */
	anchorRef: RefObject<HTMLElement | null>;
	/** Встать под рамкой, в которой лежит якорь, и занять всю её ширину. Нижнюю границу ширины задаёт `min-inline-size` в `className`. */
	fitFrame?: boolean | undefined;
	/** Пора закрыться. Убирает панель тот, кто её отрисовал. */
	onClose: (reason: PopupCloseReason) => void;
	className?: string | undefined;
	children: ReactNode;
}

/**
 * Панель поверх страницы, открыта, пока отрисована. Лежит в верхнем слое браузера,
 * поэтому её не обрезает `overflow` родителя и не перекрывает диалог.
 */
export function Popup({
	anchorRef,
	fitFrame = false,
	onClose,
	className,
	children
}: PopupProps) {
	const popupRef = useRef<HTMLDivElement>(null);
	const [isShown, setIsShown] = useState(false);

	useLayoutEffect(() => {
		const anchor = anchorRef.current;
		const popup = popupRef.current;

		if (!anchor || !popup) {
			return;
		}

		const frame = fitFrame ? anchor.parentElement : null;
		const place = frame ?? anchor;

		popup.showPopover();
		// только теперь: в скрытой панели список не прокрутить, а поиск не примет фокус
		setIsShown(true);

		const stopUpdates = autoUpdate(place, popup, () => {
			if (frame) {
				popup.style.inlineSize = `${String(frame.getBoundingClientRect().width)}px`;
			}

			void computePosition(place, popup, {
				strategy: 'fixed',
				placement: 'bottom-start',
				middleware: [flip(), shift()]
			}).then(({ x, y }) => {
				popup.style.left = `${String(x)}px`;
				popup.style.top = `${String(y)}px`;
			});
		});

		return () => {
			stopUpdates();
			popup.hidePopover();
		};
	}, [anchorRef, fitFrame]);

	useEffect(() => {
		const handlePointerDown = ({ target }: PointerEvent) => {
			const isOutside = [anchorRef.current, popupRef.current].every((element) => !element?.contains(target as Node));

			if (isOutside) {
				onClose(PopupCloseReason.Outside);
			}
		};

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.isComposing) {
				return;
			}

			if (event.key === 'Escape') {
				// иначе вместе с панелью закрылся бы диалог, в котором она стоит
				event.preventDefault();
				event.stopPropagation();
				onClose(PopupCloseReason.Escape);
			}

			if (event.key === 'Tab') {
				onClose(PopupCloseReason.Tab);
			}
		};

		// на погружении: страница может остановить событие раньше, чем оно всплывёт до документа
		document.addEventListener('pointerdown', handlePointerDown, { capture: true });
		document.addEventListener('keydown', handleKeyDown, { capture: true });

		return () => {
			document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
			document.removeEventListener('keydown', handleKeyDown, { capture: true });
		};
	}, [anchorRef, onClose]);

	return (
		<div ref={popupRef} popover='manual' className={cn(styles.popup, className)}>
			{/* поиск и список внутри панели это не контролы поля: его ошибка и подпись к ним не относятся */}
			<FieldContext value={null}>{isShown && children}</FieldContext>
		</div>
	);
}
