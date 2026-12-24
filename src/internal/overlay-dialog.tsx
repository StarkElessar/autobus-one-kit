import styles from './overlay-dialog.module.scss';

import cn from 'classnames';
import { type CSSProperties, type MouseEvent, type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { FieldContext } from './field-context';
import { getTopModal, openLayer, subscribeLayers } from './layers';

interface OverlayDialogProps {
	ref: RefObject<HTMLDialogElement | null>;
	/**
	 * Страница под окном недоступна. Решается при открытии: сменить режим значит закрыть окно и открыть заново.
	 * Поверх модального модальным станет любое: иначе оно осталось бы под ним.
	 */
	modal: boolean;
	onEscape: () => void;
	/** Нажали и отпустили мышь по затемнённой странице. */
	onOutsideClick?: (() => void) | undefined;
	role?: 'alertdialog' | undefined;
	'aria-describedby'?: string | undefined;
	'aria-label'?: string | undefined;
	'aria-labelledby'?: string | undefined;
	'data-maximized'?: boolean | undefined;
	'data-dragging'?: boolean | undefined;
	className?: string | undefined;
	style?: CSSProperties | undefined;
	children: ReactNode;
}

/** Обычные окна снизу вверх. Модальные лежат в верхнем слое браузера, порядок там свой. */
let stack: readonly HTMLDialogElement[] = [];

const setStack = (next: readonly HTMLDialogElement[]) => {
	stack = next;
	stack.forEach((dialog, index) => {
		dialog.style.zIndex = `calc(var(--autobus-window-layer) + ${String(index)})`;
	});
};

/** Затемнение это часть самого `<dialog>`, отличить его от окна можно только по месту. */
const isOutside = ({ target, currentTarget, clientX, clientY }: MouseEvent<HTMLElement>) => {
	const { left, top, right, bottom } = currentTarget.getBoundingClientRect();

	return target === currentTarget && (clientX < left || clientX > right || clientY < top || clientY > bottom);
};

/** Окно на `<dialog>`, открыто, пока отрисовано. Закрывает его только страница. */
export function OverlayDialog({
	ref,
	modal,
	onEscape,
	onOutsideClick,
	className,
	children,
	...rest
}: OverlayDialogProps) {
	const onEscapeRef = useRef(onEscape);
	const isOutsideRef = useRef(false);
	const [isModalWanted] = useState(modal);
	const [isShown, setIsShown] = useState(false);

	useLayoutEffect(() => {
		onEscapeRef.current = onEscape;
	});

	useLayoutEffect(
		() => {
			const dialog = ref.current;

			if (!dialog) {
				return;
			}

			const isModal = isModalWanted || getTopModal() !== null;

			// раньше показа: списки и меню закроются и вернут фокус, а <dialog> запомнит, где он был
			const closeLayer = openLayer({
				takesEscape: () => isModal || dialog.contains(document.activeElement),
				onEscape: () => {
					onEscapeRef.current();
				},
				modal: isModal ? dialog : undefined
			});

			const unsubscribe = subscribeLayers(() => {
				dialog.toggleAttribute('data-covered', getTopModal() !== dialog);
			});

			const raise = () => {
				setStack([...stack.filter((other) => other !== dialog), dialog]);
			};

			if (isModal) {
				dialog.showModal();
			}
			else {
				dialog.show();
				raise();
				// не через React: там сюда дошло бы и то, что случилось в окне, открытом из этого
				dialog.addEventListener('pointerdown', raise, { capture: true });
				dialog.addEventListener('focusin', raise);
			}

			dialog.focus({ preventScroll: true });
			// только теперь: до показа поле с autoFocus фокус не примет

			setIsShown(true);

			return () => {
				dialog.removeEventListener('pointerdown', raise, { capture: true });
				dialog.removeEventListener('focusin', raise);
				setStack(stack.filter((other) => other !== dialog));
				unsubscribe();
				closeLayer();
				// возвращает фокус
				dialog.close();
			};
		},
		[ref, isModalWanted]
	);

	return createPortal(
		<dialog
			{...rest}
			ref={ref}
			tabIndex={-1}
			className={cn(styles.dialog, className)}
			// кнопка «Назад» на Android. Esc сюда не доходит, его разбирают слои
			onCancel={(event) => {
				if (event.target === event.currentTarget) {
					event.preventDefault();
					onEscape();
				}
			}}
			// события React всплывают по компонентам, то есть в форму и строку таблицы, из которых окно открыто
			onSubmit={(event) => {
				const { submitter } = event.nativeEvent;
				const method = submitter?.getAttribute('formmethod') ?? (event.target).method;

				event.stopPropagation();

				// такая форма закрыла бы окно сама, без страницы
				if (method === 'dialog') {
					event.preventDefault();
				}
			}}
			onPointerDown={(event) => {
				isOutsideRef.current = isOutside(event);
			}}
			onClick={(event) => {
				event.stopPropagation();

				// нажали в окне, а отпустили снаружи: это выделяли текст
				if (isOutsideRef.current && isOutside(event)) {
					onOutsideClick?.();
				}
			}}
		>
			{/* окно открыли из поля, но его ошибка и подпись к тому, что внутри, не относятся */}
			<FieldContext value={null}>{isShown && children}</FieldContext>
		</dialog>,
		document.body
	);
}
