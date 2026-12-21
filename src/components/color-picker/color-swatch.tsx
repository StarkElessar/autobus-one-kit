import styles from './color-picker.module.scss';

import cn from 'classnames';

import { useTranslate } from '#internal/kit-context';

import { toHex } from './color';

interface ColorPreviewProps {
	value: string | null | undefined;
	className?: string | undefined;
}

/** Образец цвета: один и тот же в поле, предпросмотре панели и `ColorSwatch`. */
export function ColorPreview({
	value,
	className
}: ColorPreviewProps) {
	const translate = useTranslate();
	const color = toHex(value);

	return (
		<span
			className={cn(styles.sample, className)}
			data-empty={color === null || undefined}
			aria-label={color === null ? translate('noColor') : undefined}
			title={color === null ? translate('noColor') : undefined}
		>
			<span className={styles.sampleMask} style={color === null ? undefined : { backgroundColor: color }}/>
		</span>
	);
}

export interface ColorSwatchProps {
	value: string | null | undefined;
	className?: string | undefined;
}

/** Цвет в режиме просмотра: образец и код или прочерк, если цвета нет. */
export function ColorSwatch({
	value,
	className
}: ColorSwatchProps) {
	const color = toHex(value);

	return (
		<span className={cn(styles.swatch, className)}>
			<ColorPreview value={color}/>
			<span className={styles.swatchText}>{color ?? '—'}</span>
		</span>
	);
}
