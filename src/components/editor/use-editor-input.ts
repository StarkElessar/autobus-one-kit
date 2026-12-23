import { type KeyboardEvent, type MouseEvent, type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import type { EditorHistory } from './dom/create-history';
import { crossesBlocks } from './dom/crosses-blocks';
import { deleteSelection } from './dom/delete-selection';
import type { EditorFormat } from './dom/dom-types';
import { insertEnter } from './dom/insert-enter';
import { insertFragment } from './dom/insert-fragment';
import { textToFragment } from './dom/text-to-fragment';
import { toggleFormat } from './dom/toggle-format';
import type { useEditorCommands } from './use-editor-commands';
import type { useEditorSelection } from './use-editor-selection';

interface InputOptions {
	rootRef: RefObject<HTMLDivElement | null>;
	historyRef: RefObject<EditorHistory | null>;
	isEditable: boolean;
	selection: ReturnType<typeof useEditorSelection>;
	commands: ReturnType<typeof useEditorCommands>;
	sync: () => void;
}

const formatKeys: Partial<Record<string, EditorFormat>> = { KeyB: 'bold', KeyI: 'italic', KeyU: 'underline' };
const formatInputs: Partial<Record<string, EditorFormat>> = { formatBold: 'bold', formatItalic: 'italic', formatUnderline: 'underline' };

/** Набор с клавиатуры. Буквы внутри абзаца ставит сам браузер, остальное редактор. */
export function useEditorInput({
	rootRef,
	historyRef,
	isEditable,
	selection,
	commands,
	sync
}: InputOptions) {
	// экранная клавиатура сама включает заглавные буквы, поэтому Shift из события Enter не годится
	const isShiftHeldRef = useRef(false);

	const handleBeforeInput = (event: InputEvent) => {
		const { inputType, data, cancelable } = event;
		const { current: root } = rootRef;
		const format = formatInputs[inputType];

		if (!root || !isEditable) {
			return;
		}

		if (inputType === 'insertParagraph' || inputType === 'insertLineBreak') {
			event.preventDefault();
			commands.run((place, range) => {
				insertEnter(place, range, isShiftHeldRef.current);
			});

			return;
		}

		if (inputType === 'historyUndo' || inputType === 'historyRedo') {
			event.preventDefault();
			commands.move(inputType === 'historyUndo' ? 'undo' : 'redo');

			return;
		}

		// меню телефона предлагает и то, чего у редактора нет
		if (inputType.startsWith('format')) {
			event.preventDefault();

			if (format) {
				commands.run((place, range) => {
					toggleFormat(place, range, format);
				});
			}

			return;
		}

		const isDelete = inputType.startsWith('delete');
		const kind = isDelete ? 'delete' : 'type';
		const [target] = event.getTargetRanges();

		const isText = inputType === 'insertText' || inputType === 'insertReplacementText';

		if (cancelable && target && crossesBlocks(root, target) && (isDelete || isText)) {
			// исправление орфографии приходит как вставка
			const text = data ?? event.dataTransfer?.getData('text/plain');
			const range = document.createRange();
			range.setStart(target.startContainer, target.startOffset);
			range.setEnd(target.endContainer, target.endOffset);
			event.preventDefault();
			commands.run(
				(place, live) => {
					deleteSelection(place, live);

					if (text) {
						insertFragment(place, live, textToFragment(text));
					}
				},
				{ range, kind }
			);

			return;
		}

		historyRef.current?.record(kind, selection.getRange(root));
	};

	const handleBeforeInputRef = useRef(handleBeforeInput);

	useLayoutEffect(
		() => {
			handleBeforeInputRef.current = handleBeforeInput;
		}
	);

	useEffect(
		() => {
			const { current: root } = rootRef;
			// onBeforeInput у React это другое событие
			const listener = (event: InputEvent) => {
				handleBeforeInputRef.current(event);
			};

			root?.addEventListener('beforeinput', listener);

			return () => {
				root?.removeEventListener('beforeinput', listener);
			};
		},
		[rootRef]
	);

	return {
		handleKeyDown: (event: KeyboardEvent) => {
			const { key, code, shiftKey, altKey } = event;
			const hasModifier = event.ctrlKey || event.metaKey;

			if (key === 'Shift') {
				isShiftHeldRef.current = true;
			}

			if (!hasModifier || altKey) {
				return;
			}

			const format = formatKeys[code];

			// Ctrl+Enter забирает страница, например для отправки
			if (key === 'Enter') {
				event.preventDefault();
			}
			else if (code === 'KeyZ' || code === 'KeyY') {
				event.preventDefault();
				commands.move(code === 'KeyY' || shiftKey ? 'redo' : 'undo');
			}
			else if (format && !shiftKey) {
				event.preventDefault();
				commands.run((root, range) => {
					toggleFormat(root, range, format);
				});
			}
		},
		handleKeyUp: ({ key }: KeyboardEvent) => {
			if (key === 'Shift') {
				isShiftHeldRef.current = false;
			}
		},
		handleBlur: () => {
			isShiftHeldRef.current = false;
		},
		handleInput: () => {
			selection.markEdited();
			sync();
		},
		handleClick: (event: MouseEvent) => {
			const { current: root } = rootRef;
			const { target } = event;

			if (!root || !isEditable || !(target instanceof Element)) {
				return;
			}

			// по ссылке правят текст, а не уходят со страницы
			if (target.closest('a')) {
				event.preventDefault();
			}

			if (target instanceof HTMLImageElement) {
				const range = document.createRange();
				range.selectNode(target);
				selection.select(root, range);
			}
		},
		/** Клавиатуры телефонов и иероглифов правку отменить не дают, поэтому выделенное убираем до неё. */
		handleCompositionStart: () => {
			const { current: root } = rootRef;
			const range = root && selection.getRange(root);

			if (range && crossesBlocks(root, range)) {
				commands.run(deleteSelection, { kind: 'type' });
			}
		}
	};
}
