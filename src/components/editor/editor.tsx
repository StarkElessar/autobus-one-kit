import styles from './editor.module.scss';
import frameStyles from '#internal/field-frame.module.scss';
import richTextStyles from '#internal/rich-text.module.scss';

import cn from 'classnames';
import {
	type ComponentPropsWithRef,
	type ReactElement,
	type Ref,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState
} from 'react';

import { useFieldControl } from '#internal/field-context';
import { sanitizeHtml } from '#internal/html/sanitize-html';
import { useTranslate } from '#internal/kit-context';
import { useFieldsetDisabled } from '#internal/use-fieldset-disabled';
import { useMergedRef } from '#internal/use-merged-ref';

import { applyImage, type EditorImage } from './dom/apply-image';
import { clearFormat } from './dom/clear-format';
import type { EditorHistory } from './dom/create-history';
import type { EditorAlign, EditorColor, EditorFormat, EditorListKind } from './dom/dom-types';
import { findImage } from './dom/find-image';
import { findLink } from './dom/find-link';
import { indent } from './dom/indent';
import { insertFragment } from './dom/insert-fragment';
import { normalizeImageUrl } from './dom/normalize-image-url';
import { normalizeUrl } from './dom/normalize-url';
import { outdent } from './dom/outdent';
import { printHtml } from './dom/print-html';
import { rangeAtEnd } from './dom/range-at-end';
import { readColor } from './dom/read-color';
import { readImage } from './dom/read-image';
import { readLinkText } from './dom/read-link-text';
import { emptySelectionState, readSelectionState } from './dom/read-selection-state';
import { removeLink } from './dom/remove-link';
import { removeLinks } from './dom/remove-links';
import { type EditorLink, setLink } from './dom/set-link';
import { setTextStyle } from './dom/set-text-style';
import type { EditorTextFormat } from './dom/text-format';
import { toggleAlign } from './dom/toggle-align';
import { toggleFormat } from './dom/toggle-format';
import { toggleList } from './dom/toggle-list';
import { writeHtml } from './dom/write-html';
import { EditorImageWindow } from './editor-image-window';
import { EditorLinkWindow } from './editor-link-window';
import { EditorToolbar } from './editor-toolbar';
import { basicEditorTools, fullEditorTools } from './editor-tools';
import { useEditorCommands } from './use-editor-commands';
import { useEditorContent } from './use-editor-content';
import { useEditorInput } from './use-editor-input';
import { useEditorSelection } from './use-editor-selection';
import { useEditorTransfer } from './use-editor-transfer';
import { useEditorUploads } from './use-editor-uploads';
import { useReturnFocus } from './use-return-focus';

export type EditorTool = 'format'
	| 'fontName'
	| 'fontSize'
	| EditorFormat
	| 'foreColor'
	| 'backColor'
	| 'cleanFormatting'
	| `align${Capitalize<EditorAlign>}`
	| 'orderedList'
	| 'unorderedList'
	| 'outdent'
	| 'indent'
	| 'link'
	| 'unlink'
	| 'image'
	| 'table'
	| 'html'
	| 'markdown'
	| 'print';

export type EditorPaste = 'clean' | 'text' | 'rich';

export interface EditorActions {
	/** Вставляет HTML на место курсора, а если его не было, в конец. */
	insertHtml: (html: string) => void;
	/** Весь текст, HTML. */
	getHtml: () => string;
	/** Заменяет весь текст. Ctrl+Z возвращает прежний. */
	setHtml: (html: string) => void;
	focus: () => void;
}

export interface EditorProps extends Omit<
	ComponentPropsWithRef<'div'>,
	'value' | 'defaultValue' | 'children' | 'contentEditable' | 'dangerouslySetInnerHTML' | 'role'
> {
	/** HTML или Markdown, смотря по `valueFormat`. `null` показывается как пустое поле. */
	value?: string | null | undefined;
	defaultValue?: string | null | undefined;
	/** Приходит на каждую правку. Пустой текст это `''`. */
	onValueChange?: ((value: string) => void) | undefined;
	/**
	 * В чём хранится значение. Чего нет в Markdown, остаётся в нём тегами.
	 * @default 'html'
	 */
	valueFormat?: EditorTextFormat | undefined;
	/**
	 * Кнопки и их порядок, среди них может стоять любой элемент страницы: `[...basicEditorTools, <Assistant key='assistant'/>]`.
	 * Внутри такого элемента редактор доступен через `useEditor`. `'full'` добавляет шрифт, выравнивание, отступы, таблицы и печать.
	 * @default 'basic'
	 */
	tools?: 'basic' | 'full' | readonly (EditorTool | ReactElement)[] | undefined;
	/**
	 * Что остаётся от вставленного: `clean` смысл без стилей, `text` только текст, `rich` всё, кроме опасного.
	 * @default 'clean'
	 */
	paste?: EditorPaste | undefined;
	/** Загружает картинку и отдаёт её адрес. Без него картинка остаётся в тексте целиком. Об ошибке сообщает страница. */
	onUploadImage?: ((file: File) => Promise<string>) | undefined;
	/** @default translate('enterData') */
	placeholder?: string | undefined;
	/**
	 * Высота текста в пикселях, кнопки в неё не входят. `'fill'` занимает всё место.
	 * @default 200
	 */
	height?: number | 'fill' | undefined;
	/** @default 'vertical' */
	resize?: 'vertical' | 'none' | undefined;
	disabled?: boolean | undefined;
	readOnly?: boolean | undefined;
	invalid?: boolean | undefined;
	actionsRef?: Ref<EditorActions> | undefined;
}

type EditorOverlay = { kind: 'color'; tool: EditorTool; property: EditorColor; value: string | null }
	| { kind: 'table' }
	| { kind: 'link'; initial: EditorLink }
	| { kind: 'image'; initial: EditorImage };

const newImage: EditorImage = { src: '', hint: '', width: '', height: '' };

/** Поле с оформленным текстом, значение это HTML или Markdown. `className` и `style` уходят на рамку, остальное на текст. */
export function Editor({
	value,
	defaultValue,
	onValueChange,
	valueFormat = 'html',
	tools = 'basic',
	paste = 'clean',
	onUploadImage,
	placeholder,
	height = 200,
	resize = 'vertical',
	disabled: ownDisabled = false,
	readOnly = false,
	invalid: ownInvalid,
	actionsRef,
	className,
	style,
	ref,
	onKeyDown,
	onKeyUp,
	onFocus,
	onBlur,
	onInput,
	onPaste,
	onDrop,
	onDragStart,
	onDragEnd,
	onDragOver,
	onClick,
	onCompositionStart,
	...rest
}: EditorProps) {
	const translate = useTranslate();
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });
	const [state, setState] = useState(emptySelectionState);
	const [overlay, setOverlay] = useState<EditorOverlay | null>(null);
	const frameRef = useRef<HTMLDivElement>(null);
	const rootRef = useRef<HTMLDivElement>(null);
	const sourceRef = useRef<HTMLTextAreaElement>(null);
	const mergedRef = useMergedRef(rootRef, ref);
	const historyRef = useRef<EditorHistory | null>(null);
	/** Человек только что открыл или закрыл исходник: фокус идёт следом. */
	const hasToggledRef = useRef(false);
	const disabled = useFieldsetDisabled(rootRef) || ownDisabled;

	const closeOverlay = () => {
		setOverlay(null);
	};

	const showState = (range: Range | null) => {
		// открыт список на панели: выделение могло уйти вместе с фокусом, а кнопка под ним меняться не должна
		if (!range && document.activeElement?.closest('[role="menu"]') && frameRef.current?.contains(document.activeElement)) {
			return;
		}

		const next = range && rootRef.current ? readSelectionState(rootRef.current, range) : emptySelectionState;
		setState((last) => JSON.stringify(last) === JSON.stringify(next) ? last : next);
	};

	const selection = useEditorSelection({
		rootRef,
		onChange: showState,
		onMove: () => {
			historyRef.current?.breakGroup();
		}
	});
	const content = useEditorContent({
		rootRef,
		value,
		defaultValue,
		onValueChange,
		valueFormat,
		historyRef,
		selection,
		isSourceLocked: ownDisabled || readOnly,
		onReplace: closeOverlay
	});
	const { sourceText, sourceMode, isEmpty, sync } = content;
	const isEditable = !disabled && !readOnly && !sourceMode;

	// править нельзя: окно закрывается совсем, а не до тех пор, пока снова можно
	if (overlay && !isEditable) {
		setOverlay(null);
	}

	const { upload, settle } = useEditorUploads({ rootRef, onUploadImage, onSettle: sync });
	const commands = useEditorCommands({
		rootRef,
		isEditable,
		historyRef,
		sync,
		selection,
		settleUploads: settle
	});
	const input = useEditorInput({
		rootRef,
		historyRef,
		isEditable,
		selection,
		commands,
		sync
	});
	const transfer = useEditorTransfer({
		rootRef,
		isEditable,
		paste,
		selection,
		commands,
		upload
	});
	const contentProps = {
		'aria-invalid': invalid || undefined,
		'data-resize': resize,
		'data-fill': height === 'fill' || undefined,
		'style': typeof height === 'number' ? { blockSize: height } : undefined
	};

	const focusText = () => {
		const { current: root } = rootRef;

		if (sourceMode) {
			sourceRef.current?.focus();
		}
		else if (root && !disabled) {
			selection.select(root, selection.getRange(root));
		}
	};

	const openColor = (tool: EditorTool, property: EditorColor) => {
		commands.peek((root, range) => {
			setOverlay(overlay?.kind === 'color' && overlay.tool === tool
				? null
				: { kind: 'color', tool, property, value: readColor(root, range, property) });
		});
	};

	const format = (name: EditorFormat) => () => {
		commands.run((root, range) => {
			toggleFormat(root, range, name);
		});
	};

	const align = (side: EditorAlign) => () => {
		commands.run((root, range) => {
			toggleAlign(root, range, side);
		});
	};

	const list = (kind: EditorListKind) => () => {
		commands.run((root, range) => {
			toggleList(root, range, kind);
		});
	};

	const toggleSource = (mode: EditorTextFormat) => () => {
		hasToggledRef.current = true;
		content.toggleSource(mode);
	};

	/** Списки шрифтов и форматов открывает сама панель. */
	const toolActions: Partial<Record<EditorTool, () => void>> = {
		bold: format('bold'),
		italic: format('italic'),
		underline: format('underline'),
		strikethrough: format('strikethrough'),
		subscript: format('subscript'),
		superscript: format('superscript'),
		alignLeft: align('left'),
		alignCenter: align('center'),
		alignRight: align('right'),
		alignJustify: align('justify'),
		orderedList: list('ol'),
		unorderedList: list('ul'),
		outdent: () => {
			commands.run(outdent);
		},
		indent: () => {
			commands.run(indent);
		},
		unlink: () => {
			commands.run(removeLinks);
		},
		table: () => {
			setOverlay(overlay?.kind === 'table' ? null : { kind: 'table' });
		},
		print: () => {
			if (rootRef.current) {
				printHtml(rootRef.current, content.getHtml());
			}
		},
		backColor: () => {
			openColor('backColor', 'background-color');
		},
		foreColor: () => {
			openColor('foreColor', 'color');
		},
		cleanFormatting: () => {
			commands.run(clearFormat);
		},
		link: () => {
			commands.peek((root, range) => {
				const link = findLink(root, range);

				setOverlay({
					kind: 'link',
					initial: {
						href: link?.getAttribute('href') ?? '',
						text: readLinkText(root, range),
						title: link?.title ?? '',
						blank: !link || link.target === '_blank'
					}
				});
			});
		},
		image: () => {
			commands.peek((root, range) => {
				const image = findImage(root, range);
				setOverlay({ kind: 'image', initial: image ? readImage(image) : newImage });
			});
		},
		html: toggleSource('html'),
		markdown: toggleSource('markdown')
	};

	const saveLink = (link: EditorLink): boolean => {
		const href = normalizeUrl(link.href);

		if (href === null && link.href.trim() !== '') {
			return false;
		}

		commands.run(href === null ? removeLink : (root, range) => {
			setLink(root, range, { ...link, href });
		});
		closeOverlay();

		return true;
	};

	const saveImage = (values: EditorImage): boolean => {
		const isKept = overlay?.kind === 'image' && overlay.initial.src === values.src;
		const src = isKept ? values.src : normalizeImageUrl(values.src);

		if (src === null) {
			return false;
		}

		commands.run((root, range) => {
			const existing = findImage(root, range);
			const image = existing ?? document.createElement('img');
			applyImage(image, { ...values, src });

			if (!existing) {
				const fragment = document.createDocumentFragment();
				fragment.append(image);
				insertFragment(root, range, fragment);
			}
		});
		closeOverlay();

		return true;
	};

	const actions: EditorActions = {
		focus: () => {
			focusText();
			frameRef.current?.scrollIntoView({ block: 'nearest' });
		},
		getHtml: content.getHtml,
		setHtml: (html) => {
			if (sourceMode && !disabled) {
				content.replaceSource(html);

				return;
			}

			commands.run(
				(root, range) => {
					writeHtml(root, html);

					const end = rangeAtEnd(root);
					range.setStart(end.startContainer, end.startOffset);
					range.collapse(true);
				},
				{ keepFocus: document.activeElement !== rootRef.current }
			);
			closeOverlay();
		},
		insertHtml: (html) => {
			if (sourceMode && !disabled) {
				content.appendSource(html);

				return;
			}

			commands.run(
				(root, range) => {
					insertFragment(root, range, sanitizeHtml(html));
				},
				{ keepFocus: document.activeElement !== rootRef.current }
			);
		}
	};

	/** Событие сначала получает страница. Она может оставить его себе. */
	const after = <E extends { defaultPrevented: boolean }>(page: ((event: E) => void) | undefined, own: (event: E) => void) => (
		(event: E) => {
			page?.(event);

			if (!event.defaultPrevented) {
				own(event);
			}
		}
	);

	useReturnFocus(frameRef, overlay !== null, focusText);

	useLayoutEffect(
		() => {
			if (hasToggledRef.current) {
				hasToggledRef.current = false;
				focusText();
			}
		}
	);

	useImperativeHandle(
		actionsRef,
		() => actions
	);

	return (
		<div
			ref={frameRef}
			className={cn(frameStyles.frame, styles.frame, className)}
			style={style}
			data-invalid={invalid || undefined}
			data-disabled={disabled || undefined}
			data-fill={height === 'fill' || undefined}
		>
			<EditorToolbar
				actions={actions}
				tools={tools === 'basic' ? basicEditorTools : tools === 'full' ? fullEditorTools : tools}
				state={state}
				disabled={disabled || readOnly}
				canPrint={!disabled}
				sourceMode={sourceMode}
				palette={overlay?.kind === 'color' ? overlay : null}
				isTableOpen={overlay?.kind === 'table'}
				onTool={(tool) => {
					toolActions[tool]?.();
				}}
				onCommand={commands.run}
				onColor={(color) => {
					if (overlay?.kind === 'color') {
						commands.run((root, range) => {
							setTextStyle(root, range, overlay.property, color);
						});
					}

					closeOverlay();
				}}
				onClose={closeOverlay}
			/>
			<div
				role='textbox'
				aria-multiline='true'
				aria-labelledby={labelledBy}
				aria-disabled={disabled || undefined}
				aria-readonly={readOnly || undefined}
				tabIndex={readOnly && !disabled ? 0 : undefined}
				{...rest}
				{...contentProps}
				ref={mergedRef}
				hidden={sourceMode !== null}
				contentEditable={!disabled && !readOnly}
				suppressContentEditableWarning
				data-editor-content=''
				data-placeholder={isEmpty ? placeholder ?? translate('enterData') : undefined}
				className={cn(styles.content, richTextStyles.text)}
				onKeyDown={after(onKeyDown, input.handleKeyDown)}
				onKeyUp={after(onKeyUp, input.handleKeyUp)}
				onFocus={onFocus}
				onBlur={after(onBlur, input.handleBlur)}
				onInput={after(onInput, input.handleInput)}
				onCompositionStart={after(onCompositionStart, input.handleCompositionStart)}
				onPaste={after(onPaste, transfer.handlePaste)}
				onDragStart={after(onDragStart, transfer.handleDragStart)}
				onDragEnd={after(onDragEnd, transfer.handleDragEnd)}
				onDragOver={after(onDragOver, transfer.handleDragOver)}
				onDrop={after(onDrop, transfer.handleDrop)}
				onClick={after(onClick, input.handleClick)}
			/>
			{sourceMode && (
				<textarea
					key={sourceMode}
					{...contentProps}
					{...{ onKeyDown, onKeyUp, onFocus, onBlur } as ComponentPropsWithRef<'textarea'>}
					ref={sourceRef}
					aria-label={sourceMode === 'html' ? 'HTML' : 'Markdown'}
					className={styles.content}
					disabled={disabled}
					readOnly={readOnly}
					value={sourceText}
					onChange={(event) => {
						content.changeSource(event.currentTarget.value);
					}}
				/>
			)}
			{overlay?.kind === 'link' && <EditorLinkWindow initial={overlay.initial} onSave={saveLink} onClose={closeOverlay}/>}
			{overlay?.kind === 'image' && (
				<EditorImageWindow
					initial={overlay.initial}
					onUploadImage={onUploadImage}
					onSave={saveImage}
					onClose={closeOverlay}
				/>
			)}
		</div>
	);
}
