import styles from './editor.module.scss';

import { type KeyboardEvent, type MouseEvent, type ReactElement, useState } from 'react';

import { Button } from '#components/button';
import { FieldContext } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';

import type { EditorBlockFormat } from './dom/dom-types';
import type { EditorSelectionState } from './dom/read-selection-state';
import { setBlockFormat } from './dom/set-block-format';
import { setTextStyle } from './dom/set-text-style';
import type { EditorTextFormat } from './dom/text-format';
import type { EditorActions, EditorTool } from './editor';
import { EditorColorTool } from './editor-color-tool';
import { EditorContext } from './editor-context';
import { EditorTableTool } from './editor-table-tool';
import { editorTools } from './editor-tools';
import { type EditorValueItem, EditorValueTool } from './editor-value-tool';
import type { EditorCommand } from './use-editor-commands';

interface EditorToolbarProps {
	tools: readonly (EditorTool | ReactElement)[];
	actions: EditorActions;
	/** Что стоит под курсором. */
	state: EditorSelectionState;
	/** Поле закрыто или только для чтения. */
	disabled: boolean;
	/** Печатать можно и там, где править нельзя. */
	canPrint: boolean;
	/** Вместо текста открыт исходник. */
	sourceMode: EditorTextFormat | null;
	/** Открытая палитра и цвет под курсором. */
	palette: { tool: EditorTool; value: string | null } | null;
	/** Открыта сетка с размером новой таблицы. */
	isTableOpen: boolean;
	onTool: (tool: EditorTool) => void;
	/** Правка, которой не нужно ничего, кроме текста. */
	onCommand: (command: EditorCommand) => void;
	onColor: (value: string | null) => void;
	/** Закрывает палитру и сетку. */
	onClose: () => void;
}

const headingLevels = [1, 2, 3, 4, 5, 6] as const;
const fonts = ['Arial', 'Courier New', 'Georgia', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const fontSizes = [10, 12, 14, 16, 18, 20, 24, 28, 36];

/** Фокус остаётся в тексте: на телефоне клавиатура не прячется. */
const keepFocus = (event: MouseEvent) => {
	event.preventDefault();
};

/** Панель кнопок: одна остановка Tab, дальше ходят стрелки. */
export function EditorToolbar({
	tools,
	actions,
	state,
	disabled,
	canPrint,
	sourceMode,
	palette,
	isTableOpen,
	onTool,
	onCommand,
	onColor,
	onClose
}: EditorToolbarProps) {
	const translate = useTranslate();
	const [lastTool, setLastTool] = useState<EditorTool | null>(null);

	const isAvailable = (tool: EditorTool) => {
		if (tool === 'print') {
			return canPrint && !sourceMode;
		}

		if (disabled || sourceMode && tool !== 'html' && tool !== 'markdown') {
			return false;
		}

		return tool === 'outdent' ? state.canOutdent : tool !== 'unlink' || state.hasLinks;
	};

	const available = tools.filter((tool): tool is EditorTool => typeof tool === 'string' && isAvailable(tool));
	const tabStop = lastTool && available.includes(lastTool) ? lastTool : available[0];

	const handleKeyDown = ({ key, target, currentTarget }: KeyboardEvent<HTMLDivElement>) => {
		const step = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft');
		const buttons = [...currentTarget.querySelectorAll<HTMLElement>('[data-editor-tool]:enabled')];
		const index = buttons.indexOf(target as HTMLElement);

		if (step !== 0 && index >= 0) {
			buttons[(index + step + buttons.length) % buttons.length]?.focus();
		}
	};

	const defaultItem: EditorValueItem = { value: null, label: translate('editorDefaultStyle') };

	/** Списки на панели: из чего выбирают и что написано на кнопке. */
	const valueTools = {
		format: {
			items: [
				{ value: 'p', label: translate('editorParagraph') },
				...headingLevels.map((level) => ({ value: `h${String(level)}`, label: translate('editorHeading', { level }) })),
				{ value: 'blockquote', label: translate('editorQuote') }
			],
			value: state.format,
			onSelect: (value: string | null) => {
				onCommand((root, range) => {
					setBlockFormat(root, range, value as EditorBlockFormat);
				});
			}
		},
		fontName: {
			items: [defaultItem, ...fonts.map((font) => ({ value: font, label: font, fontFamily: font }))],
			value: state.fontName,
			onSelect: (value: string | null) => {
				onCommand((root, range) => {
					setTextStyle(root, range, 'font-family', value);
				});
			}
		},
		fontSize: {
			items: [defaultItem, ...fontSizes.map((size) => ({ value: `${String(size)}px`, label: String(size) }))],
			value: state.fontSize,
			onSelect: (value: string | null) => {
				onCommand((root, range) => {
					setTextStyle(root, range, 'font-size', value);
				});
			}
		}
	};

	return (
		<div role='toolbar' data-affix className={styles.toolbar} onKeyDown={handleKeyDown}>
			{tools.map((tool, index) => {
				if (typeof tool !== 'string') {
					return (
						<EditorContext key={tool.key ?? index} value={{ ...actions, disabled: disabled || sourceMode !== null }}>
							{/* подпись и ошибка поля относятся к тексту, а не к элементу страницы */}
							<FieldContext value={null}>{tool}</FieldContext>
						</EditorContext>
					);
				}

				const { icon, message, canStay } = editorTools[tool];
				const buttonProps = {
					...icon && { icon },
					'aria-label': translate(message),
					'title': translate(message),
					'disabled': !isAvailable(tool),
					'tabIndex': tool === tabStop ? 0 : -1,
					'data-affix': true,
					'data-editor-tool': tool,
					'onMouseDown': keepFocus,
					'onFocus': () => {
						setLastTool(tool);
					},
					'onClick': () => {
						onTool(tool);
					}
				};

				if (tool === 'backColor' || tool === 'foreColor') {
					return (
						<EditorColorTool
							key={tool}
							{...buttonProps}
							isOpen={palette?.tool === tool}
							value={palette?.value ?? null}
							onSelect={onColor}
							onClose={onClose}
						/>
					);
				}

				if (tool === 'table') {
					return (
						<EditorTableTool
							key={tool}
							{...buttonProps}
							isInTable={state.isInTable}
							isOpen={isTableOpen}
							onCommand={onCommand}
							onClose={onClose}
						/>
					);
				}

				if (tool === 'format' || tool === 'fontName' || tool === 'fontSize') {
					const { items, value, onSelect } = valueTools[tool];

					return (
						<EditorValueTool
							key={tool}
							{...buttonProps}
							data-value-tool={tool}
							items={items}
							value={value}
							onSelect={onSelect}
						>
							{value === null
								? translate(message)
								: items.find((item) => item.value === value)?.label ?? value}
						</EditorValueTool>
					);
				}

				return (
					<Button
						key={tool}
						{...buttonProps}
						aria-pressed={canStay ? state.active.includes(tool) || tool === sourceMode : undefined}
					/>
				);
			})}
		</div>
	);
}
