import { createContext } from 'react';

import type { EditorActions } from './editor';

export interface EditorApi extends EditorActions {
	/** Кнопки редактора сейчас недоступны: поле закрыто, только для чтения или показан HTML. */
	disabled: boolean;
}

/** Редактор для инструментов на его панели. Вне панели `null`. */
export const EditorContext = createContext<EditorApi | null>(null);
