import styles from './editor.module.scss';

import { type ComponentPropsWithRef, useRef } from 'react';

import { Button } from '#components/button';
import { Popup } from '#internal';
import { useTranslate } from '#internal/kit-context';

import { defaultPalette } from '../color-picker/color';
import { ColorPalette } from '../color-picker/color-palette';

interface EditorColorToolProps extends ComponentPropsWithRef<typeof Button> {
	isOpen: boolean;
	/** Цвет под курсором. */
	value: string | null;
	/** `null`: цвет сняли. */
	onSelect: (value: string | null) => void;
	onClose: () => void;
}

/** Кнопка цвета и палитра под ней. */
export function EditorColorTool({
	isOpen,
	value,
	onSelect,
	onClose,
	...buttonProps
}: EditorColorToolProps) {
	const translate = useTranslate();
	const buttonRef = useRef<HTMLButtonElement>(null);

	return (
		<>
			<Button ref={buttonRef} aria-haspopup='dialog' aria-expanded={isOpen} {...buttonProps}/>
			{isOpen && (
				<Popup anchor={buttonRef} look='menu' isTabInside onClose={onClose}>
					<div className={styles.colorPanel}>
						<ColorPalette items={defaultPalette} columns={10} value={value} onSelect={onSelect}/>
						<Button
							onClick={() => {
								onSelect(null);
							}}
						>
							{translate('clearColor')}
						</Button>
					</div>
				</Popup>
			)}
		</>
	);
}
