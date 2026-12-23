import { Button, type ButtonProps } from '#components/button';

import { useEditor } from './use-editor';

export type EditorButtonProps = Omit<ButtonProps, 'as'>;

/** Своя кнопка на панели: недоступна вместе с кнопками редактора, по ней ходят стрелки, фокус остаётся в тексте. */
export function EditorButton({ disabled = false, onMouseDown, ...rest }: EditorButtonProps) {
	const editor = useEditor();

	return (
		<Button
			{...rest}
			disabled={disabled || editor.disabled}
			data-affix
			data-editor-tool='own'
			onMouseDown={(event) => {
				onMouseDown?.(event);
				event.preventDefault();
			}}
		/>
	);
}
