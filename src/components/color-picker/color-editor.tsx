import styles from './color-picker.module.scss';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { Button } from '#components/button';
import { ButtonGroup } from '#components/button-group';
import { dropletSlashIcon, dropletSliderIcon, paletteIcon } from '#icons';
import { useTranslate } from '#internal/kit-context';

import { ColorGradient } from './color-gradient';
import { ColorPalette } from './color-palette';
import type { ColorPaletteItem, ColorView } from './color-picker';
import { ColorPreview } from './color-swatch';

interface ColorEditorProps {
	draft: string | null;
	previous: string | null;
	views: readonly ColorView[];
	palette: readonly ColorPaletteItem[];
	paletteColumns: number;
	buttons: boolean;
	clearable: boolean;
	/** Меняется, когда цвет поставила страница: недописанный ввод сбрасывается. */
	resetKey: number;
	onDraftChange: (value: string | null) => void;
	onApply: (value: string | null) => void;
	onCancel: () => void;
}

/** Содержимое панели: виды, предпросмотр и действия. */
export function ColorEditor({
	draft,
	previous,
	resetKey,
	views,
	palette,
	paletteColumns,
	buttons,
	clearable,
	onDraftChange,
	onApply,
	onCancel
}: ColorEditorProps) {
	const translate = useTranslate();
	const rootRef = useRef<HTMLDivElement>(null);
	const [view, setView] = useState<ColorView>(views[0] ?? 'gradient');
	const [hue, setHue] = useState(0);
	const visibleView = views.includes(view) ? view : views[0] ?? 'gradient';

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.altKey && event.key === 'ArrowUp') {
			event.preventDefault();
			onCancel();
			return;
		}

		if (event.key === 'Tab') {
			event.stopPropagation();
		}

		if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) {
			return;
		}

		const root = rootRef.current;

		if (!root) {
			return;
		}

		const items = [...root.querySelectorAll<HTMLElement>('button, input, [tabindex]')]
			.filter((element) => !element.hasAttribute('disabled') && element.tabIndex >= 0);
		const first = items[0];
		const last = items[items.length - 1];

		if (!first || !last) {
			return;
		}

		const active = document.activeElement;
		const isInside = active instanceof HTMLElement && items.includes(active);

		if (event.shiftKey) {
			if (!isInside || active === first) {
				event.preventDefault();
				last.focus();
			}
		}
		else if (!isInside || active === last) {
			event.preventDefault();
			first.focus();
		}
	};

	useEffect(
		() => {
			const root = rootRef.current;

			if (!root) {
				return;
			}

			const selected = visibleView === 'palette'
				? root.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')
				: null;
			const selector = visibleView === 'gradient' ? '[data-color-handle="saturation"]' : '[role="option"]';
			const target = selected ?? root.querySelector<HTMLElement>(selector);

			target?.focus({ preventScroll: true });
		},
		[visibleView]
	);

	return (
		<div ref={rootRef} className={styles.editor} onKeyDown={handleKeyDown}>
			<div className={styles.header}>
				<div className={styles.headerActions}>
					{views.length > 1 && (
						<ButtonGroup.Root
							value={visibleView}
							onValueChange={setView}
						>
							{views.map((item) => (
								<ButtonGroup.Item
									key={item}
									value={item}
									icon={item === 'gradient' ? dropletSliderIcon : paletteIcon}
									aria-label={translate(item === 'gradient' ? 'colorGradient' : 'colorPalette')}
								/>
							))}
						</ButtonGroup.Root>
					)}
					{clearable && (
						<Button
							icon={dropletSlashIcon}
							aria-label={translate('clearColor')}
							onClick={() => {
								if (buttons) {
									onDraftChange(null);
								}
								else {
									onApply(null);
								}
							}}
						/>
					)}
				</div>
				<div className={styles.preview}>
					<button
						type='button'
						className={styles.previous}
						aria-label={translate('previousColor')}
						onClick={() => {
							onDraftChange(previous);
						}}
					>
						<ColorPreview value={previous}/>
					</button>
					<span className={styles.current} aria-label={translate('newColor')}>
						<ColorPreview value={draft}/>
					</span>
				</div>
			</div>
			<div className={styles.views}>
				{visibleView === 'gradient' ? (
					<ColorGradient
						value={draft}
						resetKey={resetKey}
						hue={hue}
						onHueChange={setHue}
						onChange={onDraftChange}
						onEnter={(hex) => {
							if (!buttons) {
								onApply(hex ?? draft);
							}
						}}
					/>
				) : (
					<ColorPalette
						items={palette}
						columns={paletteColumns}
						value={draft}
						onSelect={(hex) => {
							if (buttons) {
								onDraftChange(hex);
							}
							else {
								onApply(hex);
							}
						}}
					/>
				)}
			</div>
			{buttons && (
				<div className={styles.footer}>
					<Button
						variant='primary'
						onClick={() => {
							onApply(draft);
						}}
					>
						{translate('apply')}
					</Button>
					<Button onClick={onCancel}>{translate('cancel')}</Button>
				</div>
			)}
		</div>
	);
}
