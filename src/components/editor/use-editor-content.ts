import { type RefObject, useContext, useLayoutEffect, useRef, useState } from 'react';

import { FieldContext } from '#internal/field-context';

import { cleanHtml } from './dom/clean-html';
import { createHistory, type EditorHistory } from './dom/create-history';
import { isEmptyContent } from './dom/is-empty-content';
import { isSameHtml } from './dom/is-same-html';
import { readHtml } from './dom/read-html';
import { writeHtml } from './dom/write-html';
import type { useEditorSelection } from './use-editor-selection';

interface EditorContentOptions {
	rootRef: RefObject<HTMLDivElement | null>;
	value: string | null | undefined;
	defaultValue: string | null | undefined;
	onValueChange: ((value: string) => void) | undefined;
	historyRef: RefObject<EditorHistory | null>;
	selection: Pick<ReturnType<typeof useEditorSelection>, 'replace'>;
	/** Код не показывать, даже если его открыли. */
	isHtmlLocked: boolean;
	/** Текст стал другим не из-за правки: открытое окно и палитра относились к прежнему. */
	onReplace: () => void;
}

/** Код, который набирают, и значение, которое из него получилось. */
interface EditorSource {
	text: string;
	value: string;
}

/** Значение, его показ в тексте, история отмены и режим HTML. */
export function useEditorContent({
	rootRef,
	value,
	defaultValue,
	onValueChange,
	historyRef,
	selection,
	isHtmlLocked,
	onReplace
}: EditorContentOptions) {
	const field = useContext(FieldContext);
	const [ownValue, setOwnValue] = useState(defaultValue ?? '');
	const [isHtmlOpen, setIsHtmlOpen] = useState(false);
	const [source, setSource] = useState<EditorSource | null>(null);
	const [isEmpty, setIsEmpty] = useState(false);
	// страница могла не принять правку: перерисовка вернёт прежний текст
	const [revision, setRevision] = useState(0);
	/** Значение, которое сейчас стоит в тексте. */
	const shownRef = useRef<string | null>(null);
	const current = value === undefined ? ownValue : value ?? '';
	const isHtml = isHtmlOpen && !isHtmlLocked;
	// страница могла вернуть то же в другой записи: набранное под руками не меняется
	const sourceText = source && isSameHtml(source.value, current) ? source.text : current;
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

	const changeHtml = (text: string) => {
		const next = cleanHtml(text);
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

			if (!root || isHtml || shownRef.current === current) {
				return;
			}

			const isFirst = shownRef.current === null;
			shownRef.current = current;

			if (!isFirst && isSameHtml(readHtml(root), current)) {
				return;
			}

			const { selection: place, onReplace: report } = latestRef.current;

			place.replace(
				root,
				() => {
					writeHtml(root, current);
				}
			);
			historyRef.current ??= createHistory(root);
			historyRef.current.clear();
			checkEmpty(root);

			if (!isFirst) {
				report();
			}
		},
		[current, isHtml, revision, rootRef, historyRef]
	);

	return {
		/** Код для режима HTML. */
		sourceText,
		isHtml,
		isEmpty,
		/** Текст изменился: значение уходит странице. */
		sync: () => {
			const { current: root } = rootRef;

			// в режиме HTML уже поправили код, текст устарел
			if (root && !(isHtml && shownRef.current !== latestRef.current.current)) {
				checkEmpty(root);
				shownRef.current = readHtml(root);
				emit(shownRef.current);
			}
		},
		getHtml: () => latestRef.current.current,
		changeHtml,
		/** Дописывает в конец кода. Подряд, до перерисовки, тоже можно. */
		appendHtml: (html: string) => {
			changeHtml(`${latestRef.current.sourceText}${html}`);
		},
		toggleHtml: () => {
			setSource(null);
			setIsHtmlOpen(!isHtml);
		}
	};
}
