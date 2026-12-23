import { type ClipboardEvent, type DragEvent, type RefObject, useRef } from 'react';

import { copySelection } from './dom/copy-selection';
import { findDropRange } from './dom/find-drop-range';
import { insertFragment } from './dom/insert-fragment';
import { moveSelection } from './dom/move-selection';
import { readTransfer } from './dom/read-transfer';
import { transferToFragment } from './dom/transfer-to-fragment';
import type { useEditorCommands } from './use-editor-commands';
import type { useEditorSelection } from './use-editor-selection';

interface TransferOptions {
	rootRef: RefObject<HTMLDivElement | null>;
	isEditable: boolean;
	paste: 'clean' | 'text' | 'rich';
	selection: ReturnType<typeof useEditorSelection>;
	commands: ReturnType<typeof useEditorCommands>;
	upload: (file: File) => HTMLImageElement;
}

/** Вставка из буфера и перетаскивание. */
export function useEditorTransfer({
	rootRef,
	isEditable,
	paste,
	selection,
	commands,
	upload
}: TransferOptions) {
	/** Свой текст, который сейчас тащат. */
	const draggedRef = useRef<Range | null>(null);

	const insertData = (data: DataTransfer, range?: Range) => {
		const transfer = readTransfer(data);
		const fragment = document.createDocumentFragment();

		if (transfer.images.length > 0) {
			fragment.append(...transfer.images.map(upload));
		}
		else {
			fragment.append(transferToFragment(transfer, paste));
		}

		if (fragment.hasChildNodes()) {
			commands.run(
				(root, live) => {
					insertFragment(root, live, fragment);
				},
				{ range }
			);
		}
	};

	return {
		handlePaste: (event: ClipboardEvent) => {
			if (isEditable) {
				event.preventDefault();
				insertData(event.clipboardData);
			}
		},
		handleDragStart: () => {
			const { current: root } = rootRef;
			draggedRef.current = root && isEditable ? selection.getRange(root) : null;
		},
		handleDragEnd: () => {
			draggedRef.current = null;
		},
		handleDragOver: (event: DragEvent) => {
			// файл браузер иначе откроет вместо страницы. Тексту место курсора он показывает сам
			if (isEditable && event.dataTransfer.types.includes('Files')) {
				event.preventDefault();
			}
		},
		handleDrop: (event: DragEvent) => {
			const { current: root } = rootRef;
			const { current: dragged } = draggedRef;

			if (!root || !isEditable) {
				return;
			}

			event.preventDefault();
			draggedRef.current = null;

			const range = findDropRange(root, event.clientX, event.clientY) ?? selection.getRange(root);

			if (!dragged || dragged.collapsed) {
				insertData(event.dataTransfer, range);

				return;
			}

			const isCopy = event.ctrlKey || event.altKey;

			commands.run(
				(place, live) => {
					if (isCopy) {
						insertFragment(place, live, copySelection(place, dragged));
					}
					else {
						moveSelection(place, live, dragged);
					}
				},
				{ range }
			);
		}
	};
}
