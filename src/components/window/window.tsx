import styles from './window.module.scss';

import cn from 'classnames';
import { type ComponentProps, type ReactNode, useId, useRef } from 'react';

import { Icon } from '#components/icon';
import { windowIcon, windowRestoreIcon, xIcon } from '#icons';
import { OverlayDialog } from '#internal';
import { useTranslate } from '#internal/kit-context';

import { useWindowGeometry } from './use-window-geometry';
import { windowEdges } from './window-geometry';

export const WindowCloseReason = {
	Button: 'button',
	Escape: 'escape'
} as const;

export type WindowCloseReason = typeof WindowCloseReason[keyof typeof WindowCloseReason];

export interface WindowRootProps {
	/** Без него у окна нет шапки, а с ней крестика: закрывает такое окно страница. Имя тогда дайте в `aria-label`. */
	title?: ReactNode;
	'aria-label'?: string | undefined;
	/** Нажали крестик или Esc. Окно закрывается, когда страница перестаёт его рисовать. */
	onClose: (reason: WindowCloseReason) => void;
	/**
	 * Ширина в пикселях.
	 * @default 600
	 */
	width?: number | undefined;
	/** Высота в пикселях вместе с шапкой и кнопками. По умолчанию по содержимому. */
	height?: number | undefined;
	/**
	 * Затемнить страницу и сделать её недоступной. Окно, открытое поверх модального, модальное всегда.
	 * У открытого окна не меняется.
	 * @default false
	 */
	modal?: boolean | undefined;
	/**
	 * Размер меняют за края и углы, двойной клик по шапке разворачивает окно.
	 * @default true
	 */
	resizable?: boolean | undefined;
	/**
	 * Кнопка «Развернуть» в шапке.
	 * @default false
	 */
	maximizable?: boolean | undefined;
	className?: string | undefined;
	/** `Window.Content` и `Window.Actions`. Их можно обернуть в `<form>`. */
	children: ReactNode;
}

function WindowRoot({
	title,
	'aria-label': label,
	onClose,
	width = 600,
	height,
	modal = false,
	resizable = true,
	maximizable = false,
	className,
	children
}: WindowRootProps) {
	const ref = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	const translate = useTranslate();
	const hasHeader = title !== undefined;
	const { isMaximized, isDragging, toggleMaximized, getDragProps, style } = useWindowGeometry(ref);

	return (
		<OverlayDialog
			ref={ref}
			modal={modal}
			aria-label={label}
			aria-labelledby={hasHeader ? titleId : undefined}
			className={cn(styles.root, className)}
			style={isMaximized ? undefined : { width, height, ...style }}
			data-maximized={isMaximized || undefined}
			data-dragging={isDragging || undefined}
			onEscape={() => {
				onClose(WindowCloseReason.Escape);
			}}
		>
			{hasHeader && (
				<div
					{...getDragProps(null)}
					className={styles.header}
					onDoubleClick={({ target }) => {
						if (resizable && !(target as Element).closest('button')) {
							toggleMaximized();
						}
					}}
				>
					<div id={titleId} className={styles.title}>{title}</div>
					{maximizable && (
						<button
							type='button'
							aria-label={translate(isMaximized ? 'restore' : 'maximize')}
							className={styles.control}
							onClick={toggleMaximized}
						>
							<Icon icon={isMaximized ? windowRestoreIcon : windowIcon}/>
						</button>
					)}
					<button
						type='button'
						aria-label={translate('close')}
						className={styles.control}
						onClick={() => {
							onClose(WindowCloseReason.Button);
						}}
					>
						<Icon icon={xIcon}/>
					</button>
				</div>
			)}
			{children}
			{resizable && !isMaximized && windowEdges.map((edge) => (
				<div
					{...getDragProps(edge)}
					key={edge}
					className={styles.edge}
					data-edge={edge}
				/>
			))}
		</OverlayDialog>
	);
}

/** Прокручивается, когда не помещается. */
function WindowContent({ className, ...rest }: ComponentProps<'div'>) {
	return <div {...rest} className={cn(styles.content, className)}/>;
}

/** Кнопки внизу окна, справа. */
function WindowActions({ className, ...rest }: ComponentProps<'div'>) {
	return <div {...rest} className={cn(styles.actions, className)}/>;
}

/** Окно поверх страницы, открыто, пока отрисовано. */
export const Window = {
	Root: WindowRoot,
	Content: WindowContent,
	Actions: WindowActions
};
