import styles from './color-picker.module.scss';

import cn from 'classnames';
import { type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '#components/button';
import { Input } from '#components/input';
import { NumericInput } from '#components/numeric-input';
import { useTranslate } from '#internal/kit-context';

import { hexToRgb, type Hsv, hsvToRgb, type Rgb, rgbToHex, rgbToHsv, toHex } from './color';

interface ColorGradientProps {
	value: string | null;
	resetKey: number;
	hue: number;
	onHueChange: (hue: number) => void;
	onChange: (hex: string) => void;
	onEnter: (hex?: string) => void;
}

const hueMax = 359;

const channels = ['r', 'g', 'b'] as const;

type Channel = typeof channels[number];

const rainbow = `linear-gradient(
	to right,
	hsl(0 100% 50%),
	hsl(60 100% 50%),
	hsl(120 100% 50%),
	hsl(180 100% 50%),
	hsl(240 100% 50%),
	hsl(300 100% 50%),
	hsl(360 100% 50%)
)`;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Цвет в HSV; у серого и чёрного оттенок нулевой, поэтому прежний берётся снаружи. */
const hsvFromValue = (value: string | null, fallbackHue: number): Hsv => {
	const hex = toHex(value);

	if (hex === null) {
		return { h: fallbackHue, s: 0, v: 1 };
	}

	const next = rgbToHsv(hexToRgb(hex));

	return next.s === 0 || next.v === 0 ? { ...next, h: fallbackHue } : next;
};

/** Градиент: квадрат насыщенности и яркости, полоса оттенка и поля цвета. */
export function ColorGradient({
	value,
	resetKey,
	hue,
	onHueChange,
	onChange,
	onEnter
}: ColorGradientProps) {
	const translate = useTranslate();
	const valueHex = toHex(value);
	const [hsv, setHsv] = useState<Hsv>(() => hsvFromValue(value, hue));
	const [knownValue, setKnownValue] = useState(value);
	const [emitted, setEmitted] = useState<string | undefined>(undefined);
	const [externalValue, setExternalValue] = useState(value);
	const [hexText, setHexText] = useState(valueHex ?? '');
	const [knownHex, setKnownHex] = useState(valueHex);
	const [hexInvalid, setHexInvalid] = useState(false);
	const [channelIssues, setChannelIssues] = useState<Record<Channel, number | null | undefined>>({
		r: undefined,
		g: undefined,
		b: undefined
	});
	const [format, setFormat] = useState<'hex' | 'rgb'>('hex');
	const rootRef = useRef<HTMLDivElement>(null);
	const focusedFieldRef = useRef<Channel | 'hex' | null>(null);
	const saturationRef = useRef<HTMLDivElement>(null);
	const hueRef = useRef<HTMLDivElement>(null);
	const channelCommitRef = useRef<string | null | undefined>(undefined);

	// своя правка уже поменяла hsv: значение снаружи догоняет её и не должно его сбрасывать
	if (value !== knownValue) {
		setKnownValue(value);

		if (value !== emitted) {
			setHsv(hsvFromValue(value, hue));
			setExternalValue(value);
		}

		setEmitted(undefined);
	}

	if (valueHex !== knownHex) {
		setKnownHex(valueHex);
		setHexText(valueHex ?? '');
		setHexInvalid(false);
		setChannelIssues({ r: undefined, g: undefined, b: undefined });
	}

	const currentHex = rgbToHex(hsvToRgb(hsv));
	const rgb = valueHex === null ? null : hexToRgb(valueHex);
	const fieldKey = `${String(resetKey)}:${externalValue ?? 'empty'}`;

	const emit = (next: Hsv) => {
		const hex = rgbToHex(hsvToRgb(next));

		setHsv(next);
		setEmitted(hex);
		onChange(hex);
	};

	const emitHex = (hex: string) => {
		setHsv(hsvFromValue(hex, hsv.h));
		setEmitted(hex);
		onChange(hex);
	};

	const changeSquare = (event: PointerEvent<HTMLDivElement>) => {
		const rect = event.currentTarget.getBoundingClientRect();

		if (rect.width === 0 || rect.height === 0) {
			return;
		}

		const s = clamp((event.clientX - rect.left) / rect.width, 0, 1);
		const v = 1 - clamp((event.clientY - rect.top) / rect.height, 0, 1);

		emit({ ...hsv, s, v });
	};

	const startSquare = (event: PointerEvent<HTMLDivElement>) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		saturationRef.current?.focus({ preventScroll: true });
		changeSquare(event);
	};

	const moveSquare = (event: PointerEvent<HTMLDivElement>) => {
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			changeSquare(event);
		}
	};

	const endPointer = (event: PointerEvent<HTMLDivElement>) => {
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
	};

	const changeHue = (event: PointerEvent<HTMLDivElement>) => {
		const rect = event.currentTarget.getBoundingClientRect();

		if (rect.width === 0) {
			return;
		}

		const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);

		emit({ ...hsv, h: Math.round(ratio * hueMax) });
	};

	const startHue = (event: PointerEvent<HTMLDivElement>) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		hueRef.current?.focus({ preventScroll: true });
		changeHue(event);
	};

	const moveHue = (event: PointerEvent<HTMLDivElement>) => {
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			changeHue(event);
		}
	};

	const handleSaturationKey = (event: KeyboardEvent<HTMLDivElement>) => {
		const { key, shiftKey, altKey, ctrlKey, metaKey } = event;

		if (altKey || ctrlKey || metaKey) {
			return;
		}

		const step = shiftKey ? 0.1 : 0.01;

		if (key === 'ArrowLeft') {
			event.preventDefault();
			emit({ ...hsv, s: clamp(hsv.s - step, 0, 1) });
		}
		else if (key === 'ArrowRight') {
			event.preventDefault();
			emit({ ...hsv, s: clamp(hsv.s + step, 0, 1) });
		}
		else if (key === 'ArrowUp') {
			event.preventDefault();
			emit({ ...hsv, v: clamp(hsv.v + step, 0, 1) });
		}
		else if (key === 'ArrowDown') {
			event.preventDefault();
			emit({ ...hsv, v: clamp(hsv.v - step, 0, 1) });
		}
		else if (key === 'Enter') {
			event.preventDefault();
			onEnter();
		}
	};

	const handleHueKey = (event: KeyboardEvent<HTMLDivElement>) => {
		const { key, shiftKey, altKey, ctrlKey, metaKey } = event;

		if (altKey || ctrlKey || metaKey) {
			return;
		}

		const step = shiftKey ? 10 : 1;

		if (key === 'ArrowLeft' || key === 'ArrowDown') {
			event.preventDefault();
			emit({ ...hsv, h: clamp(hsv.h - step, 0, hueMax) });
		}
		else if (key === 'ArrowRight' || key === 'ArrowUp') {
			event.preventDefault();
			emit({ ...hsv, h: clamp(hsv.h + step, 0, hueMax) });
		}
		else if (key === 'Home') {
			event.preventDefault();
			emit({ ...hsv, h: 0 });
		}
		else if (key === 'End') {
			event.preventDefault();
			emit({ ...hsv, h: hueMax });
		}
		else if (key === 'Enter') {
			event.preventDefault();
			onEnter();
		}
	};

	const commitHex = () => {
		const parsed = toHex(hexText);

		if (parsed === null) {
			setHexInvalid(true);
			return null;
		}

		setHexInvalid(false);
		setHexText(parsed);

		if (parsed !== valueHex) {
			emitHex(parsed);
		}

		return parsed;
	};

	const setChannel = (channel: Channel, next: number | null) => {
		if (next === null || next < 0 || next > 255) {
			channelCommitRef.current = null;
			setChannelIssues((current) => ({ ...current, [channel]: next }));
			return;
		}

		setChannelIssues((current) => ({ ...current, [channel]: undefined }));

		const base: Rgb = valueHex === null ? { r: 0, g: 0, b: 0 } : hexToRgb(valueHex);
		const nextHex = rgbToHex({ ...base, [channel]: next });
		channelCommitRef.current = nextHex;

		if (nextHex !== valueHex) {
			emitHex(nextHex);
		}
	};

	useEffect(
		() => {
			onHueChange(hsv.h);
		},
		[hsv.h, onHueChange]
	);

	useLayoutEffect(
		() => {
			const field = focusedFieldRef.current;

			if (field === null) {
				return;
			}

			const active = document.activeElement;

			if (active !== null && active !== document.body) {
				return;
			}

			const selector = field === 'hex' ? '[aria-label="HEX"]' : `[aria-label="${field.toUpperCase()}"]`;
			rootRef.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
		},
		[externalValue]
	);

	return (
		<div ref={rootRef} className={styles.gradient}>
			<div className={styles.canvas}>
				<div
					className={styles.square}
					style={{ backgroundColor: `hsl(${String(hsv.h)} 100% 50%)` }}
					onPointerDown={startSquare}
					onPointerMove={moveSquare}
					onPointerUp={endPointer}
					onPointerCancel={endPointer}
				>
					<div className={styles.squareGradient}/>
					<div
						ref={saturationRef}
						data-color-handle='saturation'
						className={styles.handle}
						role='slider'
						tabIndex={0}
						aria-label={translate('colorSaturation')}
						aria-valuetext={currentHex}
						style={{ left: `${String(hsv.s * 100)}%`, top: `${String((1 - hsv.v) * 100)}%` }}
						onKeyDown={handleSaturationKey}
					/>
				</div>
				<div
					className={styles.hue}
					style={{ backgroundImage: rainbow }}
					onPointerDown={startHue}
					onPointerMove={moveHue}
					onPointerUp={endPointer}
					onPointerCancel={endPointer}
				>
					<div
						ref={hueRef}
						className={cn(styles.handle, styles.hueHandle)}
						role='slider'
						tabIndex={0}
						aria-label={translate('colorHue')}
						aria-valuemin={0}
						aria-valuemax={hueMax}
						aria-valuenow={hsv.h}
						style={{ left: `${String(clamp(hsv.h / hueMax, 0, 1) * 100)}%` }}
						onKeyDown={handleHueKey}
					/>
				</div>
			</div>
			<div className={styles.inputs}>
				<Button
					className={styles.format}
					aria-label={translate('colorFormat')}
					onClick={() => {
						setFormat(format === 'hex' ? 'rgb' : 'hex');
					}}
				>
					{format === 'hex' ? 'HEX' : 'RGB'}
				</Button>
				{format === 'hex' ? (
					<Input
						key={fieldKey}
						className={styles.hex}
						aria-label='HEX'
						value={hexText}
						invalid={hexInvalid}
						onFocus={() => {
							focusedFieldRef.current = 'hex';
						}}
						onValueChange={setHexText}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								const parsed = commitHex();

								if (parsed !== null) {
									onEnter(parsed);
								}
							}
						}}
						onBlur={() => {
							commitHex();
							focusedFieldRef.current = null;
						}}
					/>
				) : (
					<div className={styles.channels}>
						{channels.map((channel) => (
							<div key={channel} className={styles.channel}>
								<NumericInput
									key={`${fieldKey}:${channel}`}
									className={styles.channelInput}
									aria-label={channel.toUpperCase()}
									value={channelIssues[channel] === undefined ? rgb?.[channel] ?? null : channelIssues[channel]}
									invalid={channelIssues[channel] !== undefined}
									decimals={0}
									grouping={false}
									onFocus={() => {
										focusedFieldRef.current = channel;
									}}
									onBlur={() => {
										channelCommitRef.current = undefined;
										focusedFieldRef.current = null;
									}}
									onInput={() => {
										channelCommitRef.current = undefined;
									}}
									onValueChange={(next) => {
										setChannel(channel, next);
									}}
									onKeyDown={(event) => {
										if (event.key === 'Enter') {
											event.preventDefault();
											const committed = channelCommitRef.current;

											channelCommitRef.current = undefined;

											if (committed !== null) {
												onEnter(committed);
											}
										}
									}}
								/>
								<span className={styles.channelLabel}>{channel.toUpperCase()}</span>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
