import styles from './editor.module.scss';

import { type KeyboardEvent, type MouseEvent, type ReactElement, useState } from 'react';

import { Button } from '#components/button';
import { FieldContext } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';

import type { EditorActions, EditorTool } from './editor';
import { EditorColorTool } from './editor-color-tool';
import { EditorContext } from './editor-context';
import { editorTools } from './editor-tools';

interface EditorToolbarProps {
	tools: readonly (EditorTool | ReactElement)[];
	actions: EditorActions;
	/** Нажатые кнопки. */
	active: readonly EditorTool[];
	disabled: boolean;
	isHtml: boolean;
	/** Открытая палитра и цвет под курсором. */
	palette: { tool: EditorTool; value: string | null } | null;
	onTool: (tool: EditorTool) => void;
	onColor: (value: string | null) => void;
	onPaletteClose: () => void;
}

/** Фокус остаётся в тексте: на телефоне клавиатура не прячется. */
const keepFocus = (event: MouseEvent) => {
	event.preventDefault();
};

/** Панель кнопок: одна остановка Tab, дальше ходят стрелки. */
export function EditorToolbar({
	tools,
	actions,
	active,
	disabled,
	isHtml,
	palette,
	onTool,
	onColor,
	onPaletteClose
}: EditorToolbarProps) {
	const translate = useTranslate();
	const [lastTool, setLastTool] = useState<EditorTool | null>(null);
	const isAvailable = (tool: EditorTool) => !disabled && (!isHtml || tool === 'html');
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

	return (
		<div role='toolbar' data-affix className={styles.toolbar} onKeyDown={handleKeyDown}>
			{tools.map((tool, index) => {
				if (typeof tool !== 'string') {
					return (
						<EditorContext key={tool.key ?? index} value={{ ...actions, disabled: disabled || isHtml }}>
							{/* подпись и ошибка поля относятся к тексту, а не к элементу страницы */}
							<FieldContext value={null}>{tool}</FieldContext>
						</EditorContext>
					);
				}

				const { icon, message } = editorTools[tool];
				const buttonProps = {
					icon,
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
							onClose={onPaletteClose}
						/>
					);
				}

				const canStay = tool !== 'cleanFormatting' && tool !== 'image';

				return (
					<Button
						key={tool}
						{...buttonProps}
						aria-pressed={canStay ? active.includes(tool) || tool === 'html' && isHtml : undefined}
					/>
				);
			})}
		</div>
	);
}
