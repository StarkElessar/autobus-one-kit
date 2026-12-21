import styles from './popup.module.scss';

import type { Placement } from '@floating-ui/dom';
import cn from 'classnames';
import { type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { FieldContext } from './field-context';
import { HiddenContext } from './hidden-context';
import { openLayer } from './layers';
import { type PopoverAnchor, usePopover } from './use-popover';

export const PopupCloseReason = {
	Escape: 'escape',
	/** Клик мимо панели и якоря. */
	Outside: 'outside',
	Tab: 'tab',
	/** Поверх открылось окно или сообщение. */
	Covered: 'covered',
	/** Панель лежала на вкладке, с которой ушли. Фокус уже в другом месте. */
	Hidden: 'hidden'
} as const;

export type PopupCloseReason = typeof PopupCloseReason[keyof typeof PopupCloseReason];

interface PopupProps {
	/** У чего стоит панель. Клик по этому элементу её не закрывает. */
	anchor: PopoverAnchor;
	/** @default 'bottom-start' */
	placement?: Placement | undefined;
	/**
	 * Чью ширину занять: самого якоря или рамки, в которой он лежит. Под ней панель и встаёт.
	 * Нижнюю границу ширины задаёт `min-inline-size` в `className`.
	 */
	fit?: 'anchor' | 'frame' | undefined;
	/**
	 * Список полей или меню: у них разный фон и рамка.
	 * @default 'list'
	 */
	look?: 'list' | 'menu' | undefined;
	/** Фокус ходит по контролам внутри панели: Tab в ней панель не закрывает. */
	isTabInside?: boolean | undefined;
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
	anchor,
	placement = 'bottom-start',
	fit,
	look = 'list',
	isTabInside = false,
	onClose,
	className,
	children
}: PopupProps) {
	const popupRef = useRef<HTMLDivElement>(null);
	const onCloseRef = useRef(onClose);
	const hiddenCount = useContext(HiddenContext);
	const [openedAt] = useState(hiddenCount);
	const isStale = hiddenCount !== openedAt;
	const { isShown } = usePopover(popupRef, anchor, { placement, fit });

	useLayoutEffect(() => {
		onCloseRef.current = onClose;
	});

	useLayoutEffect(
		() => {
			if (isStale) {
				onCloseRef.current(PopupCloseReason.Hidden);
			}
		},
		[isStale]
	);

	// слой открывается один раз: новый onClose не должен поднять панель над теми, что открылись после неё
	useEffect(
		() => openLayer({
			takesEscape: () => true,
			onEscape: () => {
				onCloseRef.current(PopupCloseReason.Escape);
			},
			onCovered: () => {
				onCloseRef.current(PopupCloseReason.Covered);
			}
		}),
		[]
	);

	useEffect(
		() => {
			const handlePointerDown = ({ target }: PointerEvent) => {
				const elements = ['current' in anchor ? anchor.current : null, popupRef.current];

				if (elements.every((element) => !element?.contains(target as Node))) {
					onCloseRef.current(PopupCloseReason.Outside);
				}
			};

			const handleKeyDown = (event: KeyboardEvent) => {
				const isInside = isTabInside && popupRef.current?.contains(document.activeElement);

				if (event.key === 'Tab' && !event.isComposing && !isInside) {
					onCloseRef.current(PopupCloseReason.Tab);
				}
			};

			// на погружении: страница может остановить событие раньше, чем оно всплывёт до документа
			document.addEventListener('pointerdown', handlePointerDown, { capture: true });
			document.addEventListener('keydown', handleKeyDown, { capture: true });

			return () => {
				document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
				document.removeEventListener('keydown', handleKeyDown, { capture: true });
			};
		},
		[anchor, isTabInside]
	);

	// вместе с содержимым: поиск внутри панели забрал бы фокус раньше, чем она закроется
	if (isStale) {
		return null;
	}

	return (
		<div
			ref={popupRef}
			popover='manual'
			className={cn(styles.popup, className)}
			data-look={look}
			// панель лежит поверх страницы: клик в ней не выбирает строку, в которой стоит кнопка
			onClick={(event) => {
				event.stopPropagation();

				// и не нажимает кнопку ещё раз, если та стоит в <label>
				if (!(event.target as Element).closest('a, button, input')) {
					event.preventDefault();
				}
			}}
		>
			{/* поиск и список внутри панели это не контролы поля: его ошибка и подпись к ним не относятся */}
			<FieldContext value={null}>{isShown && children}</FieldContext>
		</div>
	);
}
