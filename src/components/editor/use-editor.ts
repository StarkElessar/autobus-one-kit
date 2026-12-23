import { useContext } from 'react';

import { type EditorApi, EditorContext } from './editor-context';

/** Редактор, на панели которого стоит этот компонент: прочитать текст, заменить его, вставить на место курсора. */
export function useEditor(): EditorApi {
	const editor = useContext(EditorContext);

	if (!editor) {
		throw new Error('useEditor и EditorButton работают только внутри tools редактора');
	}

	return editor;
}
