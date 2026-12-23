import { type RefObject, useContext, useLayoutEffect, useRef, useState } from 'react';

import { FieldContext } from '#internal/field-context';

import { createHistory, type EditorHistory } from './dom/create-history';
import { isEmptyContent } from './dom/is-empty-content';
import { readHtml } from './dom/read-html';
import { convertText, type EditorTextFormat, fromHtml, isSameText, readFormat, toHtml } from './dom/text-format';
import { writeHtml } from './dom/write-html';
import type { useEditorSelection } from './use-editor-selection';

interface EditorContentOptions {
	rootRef: RefObject<HTMLDivElement | null>;
	value: string | null | undefined;
	defaultValue: string | null | undefined;
	onValueChange: ((value: string) => void) | undefined;
	/** В чём хранится значение. */
	valueFormat: EditorTextFormat;
	historyRef: RefObject<EditorHistory | null>;
	selection: Pick<ReturnType<typeof useEditorSelection>, 'replace'>;
	/** Исходник не показывать, даже если его открыли. */
	isSourceLocked: boolean;
	/** Текст стал другим не из-за правки: открытое окно и палитра относились к прежнему. */
	onReplace: () => void;
}

/** Исходник, который набирают, и значение, которое из него получилось. */
interface EditorSource {
	text: string;
	value: string;
}

/** Значение, его показ в тексте, история отмены и режимы HTML и Markdown. */
export function useEditorContent({
	rootRef,
	value,
	defaultValue,
	onValueChange,
	valueFormat,
	historyRef,
	selection,
	isSourceLocked,
	onReplace
}: EditorContentOptions) {
	const field = useContext(FieldContext);
	const [ownValue, setOwnValue] = useState(defaultValue ?? '');
	const [openMode, setOpenMode] = useState<EditorTextFormat | null>(null);
	const [source, setSource] = useState<EditorSource | null>(null);
	const [isEmpty, setIsEmpty] = useState(false);
	// страница могла не принять правку: перерисовка вернёт прежний текст
	const [revision, setRevision] = useState(0);
	/** Значение, которое сейчас стоит в тексте. */
	const shownRef = useRef<string | null>(null);
	/** HTML текста, из которого вышло это значение. */
	const shownHtmlRef = useRef('');
	const current = value === undefined ? ownValue : value ?? '';
	const sourceMode = isSourceLocked ? null : openMode;

	/** Значение в том виде, который открыт. Своя запись показывается буквально. */
	const readSource = (text: string, mode: EditorTextFormat) => mode === valueFormat ? text : convertText(text, valueFormat, mode);

	// страница могла вернуть то же в другой записи: набранное под руками не меняется
	const sourceText = source && isSameText(source.value, current, valueFormat)
		? source.text
		: sourceMode ? readSource(current, sourceMode) : '';
	const latestRef = useRef({ current, sourceText, field, onValueChange, selection, onReplace });

	const emit = (next: string) => {
		const { current: last, field: place, onValueChange: report } = latestRef.current;

		if (next === last) {
			return;
		}

		latestRef.current.current = next;
		setOwnValue(next);
		setRevision((count) => count + 1);
		report?.(next);
		place?.onEdit();
	};

	const changeSource = (text: string) => {
		const next = convertText(text, sourceMode ?? valueFormat, valueFormat);
		latestRef.current.sourceText = text;
		setSource({ text, value: next });
		emit(next);
	};

	/** Подсказка нужна пустому полю, но не поверх начатого списка и картинки, которая ещё загружается. */
	const checkEmpty = (root: HTMLElement) => {
		setIsEmpty(isEmptyContent(root) && root.querySelector('ul, ol, img') === null);
	};

	useLayoutEffect(
		() => {
			latestRef.current = { current, sourceText, field, onValueChange, selection, onReplace };
		}
	);

	useLayoutEffect(
		() => {
			const { current: root } = rootRef;

			if (!root || sourceMode || shownRef.current === current) {
				return;
			}

			const isFirst = shownRef.current === null;
			shownRef.current = current;

			if (!isFirst && isSameText(fromHtml(readHtml(root), valueFormat), current, valueFormat)) {
				return;
			}

			const { selection: place, onReplace: report } = latestRef.current;

			place.replace(
				root,
				() => {
					writeHtml(root, readFormat(current, valueFormat));
				}
			);
			shownHtmlRef.current = readHtml(root);
			historyRef.current ??= createHistory(root);
			historyRef.current.clear();
			checkEmpty(root);

			if (!isFirst) {
				report();
			}
		},
		[current, valueFormat, sourceMode, revision, rootRef, historyRef]
	);

	return {
		/** Исходник для открытого режима. */
		sourceText,
		sourceMode,
		isEmpty,
		/** Текст изменился: значение уходит странице. */
		sync: () => {
			const { current: root } = rootRef;

			// уже поправили исходник, текст устарел
			if (root && !(sourceMode && shownRef.current !== latestRef.current.current)) {
				const html = readHtml(root);
				checkEmpty(root);

				// страница могла записать то же иначе: без правки её запись не трогаем
				if (html !== shownHtmlRef.current) {
					shownHtmlRef.current = html;
					shownRef.current = fromHtml(html, valueFormat);
					emit(shownRef.current);
				}
			}
		},
		getHtml: () => {
			const { current: text } = latestRef.current;

			return valueFormat === 'html' ? text : toHtml(text, valueFormat);
		},
		changeSource,
		/** Заменяет исходник тем же, что в HTML. */
		replaceSource: (html: string) => {
			changeSource(sourceMode === 'markdown' ? convertText(html, 'html', 'markdown') : html);
		},
		/** Дописывает в конец исходника. Подряд, до перерисовки, тоже можно. */
		appendSource: (html: string) => {
			const { sourceText: text } = latestRef.current;

			if (sourceMode === 'markdown') {
				changeSource([text.trimEnd(), convertText(html, 'html', 'markdown')].filter(Boolean).join('\n\n'));
			}
			else {
				changeSource(`${text}${html}`);
			}
		},
		toggleSource: (mode: EditorTextFormat) => {
			const { current: text } = latestRef.current;
			const isOpening = sourceMode !== mode;
			setSource(isOpening ? { text: readSource(text, mode), value: text } : null);
			setOpenMode(isOpening ? mode : null);
		}
	};
}
