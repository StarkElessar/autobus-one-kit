import styles from './editor.module.scss';
import frameStyles from '#internal/field-frame.module.scss';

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
import { useTranslate } from '#internal/kit-context';
import { useFieldsetDisabled } from '#internal/use-fieldset-disabled';
import { useMergedRef } from '#internal/use-merged-ref';

import { applyImage, type EditorImage } from './dom/apply-image';
import { clearFormat } from './dom/clear-format';
import type { EditorHistory } from './dom/create-history';
import type { EditorColor } from './dom/dom-types';
import { findImage } from './dom/find-image';
import { findLink } from './dom/find-link';
import { insertFragment } from './dom/insert-fragment';
import { normalizeImageUrl } from './dom/normalize-image-url';
import { normalizeUrl } from './dom/normalize-url';
import { rangeAtEnd } from './dom/range-at-end';
import { readActiveTools } from './dom/read-active-tools';
import { readColor } from './dom/read-color';
import { readImage } from './dom/read-image';
import { readLinkText } from './dom/read-link-text';
import { removeLink } from './dom/remove-link';
import { sanitizeHtml } from './dom/sanitize-html';
import { setColor } from './dom/set-color';
import { type EditorLink, setLink } from './dom/set-link';
import { toggleFormat } from './dom/toggle-format';
import { toggleList } from './dom/toggle-list';
import { writeHtml } from './dom/write-html';
import { EditorImageWindow } from './editor-image-window';
import { EditorLinkWindow } from './editor-link-window';
import { EditorToolbar } from './editor-toolbar';
import { basicEditorTools } from './editor-tools';
import { useEditorCommands } from './use-editor-commands';
import { useEditorContent } from './use-editor-content';
import { useEditorInput } from './use-editor-input';
import { useEditorSelection } from './use-editor-selection';
import { useEditorTransfer } from './use-editor-transfer';
import { useEditorUploads } from './use-editor-uploads';
import { useReturnFocus } from './use-return-focus';

export type EditorTool = 'bold'
	| 'italic'
	| 'underline'
	| 'orderedList'
	| 'unorderedList'
	| 'backColor'
	| 'foreColor'
	| 'cleanFormatting'
	| 'link'
	| 'image'
	| 'html';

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
	/** HTML. `null` показывается как пустое поле. */
	value?: string | null | undefined;
	defaultValue?: string | null | undefined;
	/** Приходит на каждую правку. Пустой текст это `''`. */
	onValueChange?: ((value: string) => void) | undefined;
	/**
	 * Кнопки и их порядок, среди них может стоять любой элемент страницы: `[...basicEditorTools, <Assistant key='assistant'/>]`.
	 * Внутри такого элемента редактор доступен через `useEditor`.
	 * @default 'basic'
	 */
	tools?: 'basic' | readonly (EditorTool | ReactElement)[] | undefined;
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
	| { kind: 'link'; initial: EditorLink }
	| { kind: 'image'; initial: EditorImage };

const newImage: EditorImage = { src: '', hint: '', width: '', height: '' };

/** Поле с оформленным текстом, значение это HTML. `className` и `style` уходят на рамку, остальное на текст. */
export function Editor({
	value,
	defaultValue,
	onValueChange,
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
	const [active, setActive] = useState<readonly EditorTool[]>([]);
	const [overlay, setOverlay] = useState<EditorOverlay | null>(null);
	const frameRef = useRef<HTMLDivElement>(null);
	const rootRef = useRef<HTMLDivElement>(null);
	const sourceRef = useRef<HTMLTextAreaElement>(null);
	const mergedRef = useMergedRef(rootRef, ref);
	const historyRef = useRef<EditorHistory | null>(null);
	/** Человек только что открыл или закрыл код: фокус идёт следом. */
	const hasToggledRef = useRef(false);
	const disabled = useFieldsetDisabled(rootRef) || ownDisabled;

	const closeOverlay = () => {
		setOverlay(null);
	};

	const showActive = (range: Range | null) => {
		const next = range && rootRef.current ? readActiveTools(rootRef.current, range) : [];
		setActive((last) => last.join() === next.join() ? last : next);
	};

	const selection = useEditorSelection({
		rootRef,
		onChange: showActive,
		onMove: () => {
			historyRef.current?.breakGroup();
		}
	});
	const content = useEditorContent({
		rootRef,
		value,
		defaultValue,
		onValueChange,
		historyRef,
		selection,
		isHtmlLocked: ownDisabled || readOnly,
		onReplace: closeOverlay
	});
	const { sourceText, isHtml, isEmpty, sync } = content;
	const isEditable = !disabled && !readOnly && !isHtml;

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

		if (isHtml) {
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

	const toolActions: Record<EditorTool, () => void> = {
		bold: () => {
			commands.run((root, range) => {
				toggleFormat(root, range, 'bold');
			});
		},
		italic: () => {
			commands.run((root, range) => {
				toggleFormat(root, range, 'italic');
			});
		},
		underline: () => {
			commands.run((root, range) => {
				toggleFormat(root, range, 'underline');
			});
		},
		orderedList: () => {
			commands.run((root, range) => {
				toggleList(root, range, 'ol');
			});
		},
		unorderedList: () => {
			commands.run((root, range) => {
				toggleList(root, range, 'ul');
			});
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
		html: () => {
			hasToggledRef.current = true;
			content.toggleHtml();
		}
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
			if (isHtml && !disabled) {
				content.changeHtml(html);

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
			if (isHtml && !disabled) {
				content.appendHtml(html);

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
				tools={tools === 'basic' ? basicEditorTools : tools}
				active={active}
				disabled={disabled || readOnly}
				isHtml={isHtml}
				palette={overlay?.kind === 'color' ? overlay : null}
				onTool={(tool) => {
					toolActions[tool]();
				}}
				onColor={(color) => {
					if (overlay?.kind === 'color') {
						commands.run((root, range) => {
							setColor(root, range, overlay.property, color);
						});
					}

					closeOverlay();
				}}
				onPaletteClose={closeOverlay}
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
				hidden={isHtml}
				contentEditable={!disabled && !readOnly}
				suppressContentEditableWarning
				data-editor-content=''
				data-placeholder={isEmpty ? placeholder ?? translate('enterData') : undefined}
				className={styles.content}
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
			{isHtml && (
				<textarea
					{...contentProps}
					{...{ onKeyDown, onKeyUp, onFocus, onBlur } as ComponentPropsWithRef<'textarea'>}
					ref={sourceRef}
					aria-label='HTML'
					className={styles.content}
					disabled={disabled}
					readOnly={readOnly}
					value={sourceText}
					onChange={(event) => {
						content.changeHtml(event.currentTarget.value);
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
