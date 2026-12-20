import styles from './tooltip.module.scss';

import { type PointerEvent, type ReactNode, type RefObject, useCallback, useEffect, useId, useRef, useState } from 'react';

import { openLayer } from '#internal/layers';
import { usePopover } from '#internal/use-popover';

export const TooltipPlacement = {
	Top: 'top',
	Bottom: 'bottom',
	Left: 'left',
	Right: 'right'
} as const;

export type TooltipPlacement = typeof TooltipPlacement[keyof typeof TooltipPlacement];

export interface TooltipProps {
	/** Текст и разметка без кнопок и ссылок: с клавиатуры до них не дойти. Пустую подсказку кит не показывает. */
	content: ReactNode;
	/**
	 * С какой стороны стоит. Если места нет, переезжает на другую.
	 * @default 'bottom'
	 */
	placement?: TooltipPlacement | undefined;
	/** Один элемент. С клавиатуры подсказка появится, если он получает фокус. */
	children: ReactNode;
}

/** Пауза перед появлением. Столько же есть у мыши, чтобы перейти с элемента на подсказку. */
const delay = 100;

const focusable = 'a[href], button, input, select, textarea, [tabindex]';

const describedBy = 'aria-describedby';

interface TooltipPanelProps {
	/** Обёртка вокруг элемента. */
	wrapperRef: RefObject<HTMLElement | null>;
	placement: TooltipPlacement;
	onClose: () => void;
	onPointerEnter: () => void;
	onPointerLeave: () => void;
	children: ReactNode;
}

function TooltipPanel({
	wrapperRef,
	placement,
	onClose,
	onPointerEnter,
	onPointerLeave,
	children
}: TooltipPanelProps) {
	const id = useId();
	const popupRef = useRef<HTMLDivElement>(null);
	const arrowRef = useRef<HTMLSpanElement>(null);
	// у самой обёртки нет ни места, ни размера
	const [anchor] = useState(() => ({
		get current() {
			return wrapperRef.current?.firstElementChild as HTMLElement | null;
		}
	}));

	usePopover(popupRef, anchor, { placement, arrowRef });

	useEffect(() => openLayer({ takesEscape: () => true, onEscape: onClose, onCovered: onClose }), [onClose]);

	useEffect(
		() => {
			const target = wrapperRef.current?.querySelector(focusable);

			if (!target) {
				return;
			}

			const getOthers = () => (target.getAttribute(describedBy) ?? '').split(' ').filter((other) => other && other !== id);

			const describe = () => {
				const next = [...getOthers(), id].join(' ');

				if (target.getAttribute(describedBy) !== next) {
					target.setAttribute(describedBy, next);
				}
			};

			// пока подсказка открыта, у поля может появиться или смениться своё описание, например ошибка
			const observer = new MutationObserver(describe);

			observer.observe(target, { attributeFilter: [describedBy] });
			describe();

			return () => {
				const others = getOthers();

				observer.disconnect();

				if (others.length > 0) {
					target.setAttribute(describedBy, others.join(' '));
				}
				else {
					target.removeAttribute(describedBy);
				}
			};
		},
		[wrapperRef, id]
	);

	useEffect(
		() => {
			const handlePointerDown = ({ target }: Event) => {
				if (!popupRef.current?.contains(target as Node) && !wrapperRef.current?.contains(target as Node)) {
					onClose();
				}
			};

			document.addEventListener('pointerdown', handlePointerDown, { capture: true });

			return () => {
				document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
			};
		},
		[wrapperRef, onClose]
	);

	return (
		<div
			ref={popupRef}
			id={id}
			popover='manual'
			role='tooltip'
			className={styles.tooltip}
			onPointerEnter={onPointerEnter}
			onPointerLeave={onPointerLeave}
			// клик по тексту не должен нажать подпись флажка, в которой стоит подсказка
			onClick={(event) => {
				event.preventDefault();
				event.stopPropagation();
			}}
		>
			{children}
			<span ref={arrowRef} className={styles.arrow}/>
		</div>
	);
}

/** Подсказка к элементу: появляется при наведении, фокусе с клавиатуры и касании. */
export function Tooltip({
	content,
	placement = TooltipPlacement.Bottom,
	children
}: TooltipProps) {
	const wrapperRef = useRef<HTMLSpanElement>(null);
	const timerRef = useRef<number>(undefined);
	const isOverPanelRef = useRef(false);
	const [isOpen, setIsOpen] = useState(false);
	const isEmpty = content === null || content === undefined || content === '' || typeof content === 'boolean';

	const change = (next: boolean, pause = 0) => {
		window.clearTimeout(timerRef.current);

		if (pause === 0) {
			setIsOpen(next);
		}
		else {
			timerRef.current = window.setTimeout(setIsOpen, pause, next);
		}
	};

	const close = useCallback(
		() => {
			isOverPanelRef.current = false;
			window.clearTimeout(timerRef.current);
			setIsOpen(false);
		},
		[]
	);

	/** Мышь ушла. Фокус с клавиатуры держит подсказку и без неё. */
	const leave = () => {
		if (!wrapperRef.current?.querySelector(':focus-visible')) {
			change(false, delay);
		}
	};

	const isTouch = ({ pointerType }: PointerEvent) => pointerType === 'touch';

	useEffect(
		() => () => {
			window.clearTimeout(timerRef.current);
		},
		[]
	);

	return (
		<>
			<span
				ref={wrapperRef}
				className={styles.anchor}
				onPointerEnter={() => {
					change(true, delay);
				}}
				onPointerLeave={(event) => {
					// палец всегда уходит с экрана: закрывает касание мимо
					if (!isTouch(event)) {
						leave();
					}
				}}
				onPointerDown={(event) => {
					if (!isTouch(event)) {
						close();
					}
				}}
				onFocus={({ target }) => {
					if (target.matches(':focus-visible')) {
						change(true);
					}
				}}
				onClick={({ detail }) => {
					// клик с клавиатуры, нажатия мыши у него нет
					if (detail === 0) {
						close();
					}
				}}
				onBlur={() => {
					// фокус уходит и тогда, когда в подсказке выделяют текст
					if (!isOverPanelRef.current) {
						close();
					}
				}}
			>
				{children}
			</span>
			{isOpen && !isEmpty && (
				<TooltipPanel
					wrapperRef={wrapperRef}
					placement={placement}
					onClose={close}
					onPointerEnter={() => {
						isOverPanelRef.current = true;
						change(true);
					}}
					onPointerLeave={() => {
						isOverPanelRef.current = false;
						leave();
					}}
				>
					{content}
				</TooltipPanel>
			)}
		</>
	);
}
