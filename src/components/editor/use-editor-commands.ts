import type { RefObject } from 'react';

import type { EditorChange, EditorHistory } from './dom/create-history';
import type { useEditorSelection } from './use-editor-selection';

export type EditorCommand = (root: HTMLElement, range: Range) => void;

export interface RunOptions {
	/** Место правки. По умолчанию то, что выделено. */
	range?: Range | undefined;
	kind?: EditorChange | undefined;
	/** Оставить фокус там, где он был. */
	keepFocus?: boolean | undefined;
}

interface CommandsOptions {
	rootRef: RefObject<HTMLDivElement | null>;
	isEditable: boolean;
	historyRef: RefObject<EditorHistory | null>;
	sync: () => void;
	selection: ReturnType<typeof useEditorSelection>;
	/** Доводит до конца картинки, которые вернула правка. */
	settleUploads: () => void;
}

/** Правки текста: шаг в историю, сама правка, выделение, значение странице. */
export function useEditorCommands({
	rootRef,
	isEditable,
	historyRef,
	sync,
	selection,
	settleUploads
}: CommandsOptions) {
	const finish = (root: HTMLElement, range: Range, keepFocus = false) => {
		settleUploads();

		if (keepFocus) {
			selection.remember(range);
		}
		else {
			selection.select(root, range);
		}

		sync();
	};

	return {
		run: (command: EditorCommand, { range: place, kind = 'command', keepFocus }: RunOptions = {}) => {
			const { current: root } = rootRef;

			if (!root || !isEditable) {
				return;
			}

			const range = place ?? selection.getRange(root);
			historyRef.current?.record(kind, range);
			command(root, range);
			finish(root, range, keepFocus);
		},
		/** Смотрит на выделенное и ничего не меняет. */
		peek: (look: EditorCommand) => {
			const { current: root } = rootRef;

			if (root && isEditable) {
				look(root, selection.getRange(root));
			}
		},
		move: (direction: 'undo' | 'redo') => {
			const { current: root } = rootRef;

			if (!root || !isEditable) {
				return;
			}

			const range = historyRef.current?.[direction](selection.getRange(root));

			if (range) {
				finish(root, range);
			}
		}
	};
}
