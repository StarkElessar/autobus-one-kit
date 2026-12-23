import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import { caretFromPath } from './dom/caret-from-path';
import { getTextBefore } from './dom/get-text-before';
import { isRangeInside } from './dom/is-range-inside';
import { rangeAtEnd } from './dom/range-at-end';
import { toPath } from './dom/range-path';
import { scrollToCaret } from './dom/scroll-to-caret';

interface SelectionOptions {
	rootRef: RefObject<HTMLDivElement | null>;
	/** `null`: выделение ушло из текста. */
	onChange: (range: Range | null) => void;
	/** Курсор передвинул человек, а не правка. */
	onMove: () => void;
}

interface CaretPlace {
	node: Node | null;
	offset: number;
}

/** Помнит, что было выделено в тексте, и возвращает это после окна и палитры. */
export function useEditorSelection({ rootRef, onChange, onMove }: SelectionOptions) {
	const lastRef = useRef<Range | null>(null);
	/** Где курсор остался после последней правки. */
	const editedRef = useRef<CaretPlace>({ node: null, offset: 0 });
	const callbacksRef = useRef({ onChange, onMove });

	/** Запоминает место после правки: следующая буква продолжит тот же шаг отмены. */
	const markEdited = () => {
		const selection = getSelection();
		editedRef.current = { node: selection?.focusNode ?? null, offset: selection?.focusOffset ?? 0 };
	};

	useLayoutEffect(
		() => {
			callbacksRef.current = { onChange, onMove };
		}
	);

	useEffect(
		() => {
			const handleChange = () => {
				const { current: root } = rootRef;
				const selection = getSelection();

				if (!root || !selection) {
					return;
				}

				const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
				const isInside = range !== null && isRangeInside(root, range);

				if (isInside) {
					lastRef.current = range.cloneRange();
				}

				if (selection.focusNode !== editedRef.current.node || selection.focusOffset !== editedRef.current.offset) {
					callbacksRef.current.onMove();
				}

				callbacksRef.current.onChange(isInside ? range : null);
			};

			const { current: text } = rootRef;
			// палец или мышь сами выбирают место, его не трогаем
			let isPointing = false;

			const handlePointerDown = () => {
				isPointing = true;
			};

			const forgetPointer = () => {
				isPointing = false;
			};

			/** Фокус вернулся сам, например закрылось окно страницы: браузер поставил бы курсор в начало. */
			const handleFocus = () => {
				const { current: last } = lastRef;
				const selection = getSelection();
				const current = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
				// то же место: выделенное справа налево осталось бы развёрнутым
				const isSame = current && last
					&& current.startContainer === last.startContainer && current.startOffset === last.startOffset
					&& current.endContainer === last.endContainer && current.endOffset === last.endOffset;

				if (!isPointing && !isSame && text && last && isRangeInside(text, last)) {
					selection?.setBaseAndExtent(last.startContainer, last.startOffset, last.endContainer, last.endOffset);
				}

				isPointing = false;
			};

			document.addEventListener('selectionchange', handleChange);
			text?.addEventListener('pointerdown', handlePointerDown);
			text?.addEventListener('pointercancel', forgetPointer);
			text?.addEventListener('blur', forgetPointer);
			text?.addEventListener('focus', handleFocus);

			return () => {
				document.removeEventListener('selectionchange', handleChange);
				text?.removeEventListener('pointerdown', handlePointerDown);
				text?.removeEventListener('pointercancel', forgetPointer);
				text?.removeEventListener('blur', forgetPointer);
				text?.removeEventListener('focus', handleFocus);
			};
		},
		[rootRef]
	);

	return {
		/** Выделенное сейчас или последнее, что было выделено. Если курсора ещё не было, конец текста. */
		getRange: (root: HTMLElement): Range => {
			const selection = getSelection();
			const current = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

			if (current && isRangeInside(root, current)) {
				return current.cloneRange();
			}

			return lastRef.current && isRangeInside(root, lastRef.current) ? lastRef.current.cloneRange() : rangeAtEnd(root);
		},
		select: (root: HTMLElement, range: Range) => {
			lastRef.current = range.cloneRange();
			root.focus({ preventScroll: true });
			getSelection()?.setBaseAndExtent(range.startContainer, range.startOffset, range.endContainer, range.endOffset);
			scrollToCaret(root, range);
			markEdited();
			onChange(range);
		},
		/** Запоминает место, не забирая фокус у страницы. */
		remember: (range: Range) => {
			lastRef.current = range.cloneRange();
		},
		/**
		 * Меняет всё содержимое. Пока фокус в тексте, курсор остаётся на прежнем месте, иначе место забывается: текст уже другой.
		 */
		replace: (root: HTMLElement, write: () => void) => {
			const selection = getSelection();
			const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
			const isInside = range !== null && isRangeInside(root, range);
			const path = isInside && document.activeElement === root ? toPath(root, range.startContainer, range.startOffset) : null;
			const before = path && range ? getTextBefore(root, range) : '';

			write();

			if (path) {
				lastRef.current = caretFromPath(root, path, before);
				selection?.collapse(lastRef.current.startContainer, lastRef.current.startOffset);
			}
			else {
				lastRef.current = null;

				if (isInside) {
					selection?.removeAllRanges();
				}
			}
		},
		markEdited
	};
}
