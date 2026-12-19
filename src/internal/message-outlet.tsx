import styles from './message-outlet.module.scss';

import { type ReactNode, useId, useRef } from 'react';

import { Button, ButtonVariant } from '#components/button';
import { Icon } from '#components/icon';
import { checkIcon, xIcon } from '#icons';

import { useTranslate } from './kit-context';
import { type Message, messageQueue } from './message-queue';
import { OverlayDialog } from './overlay-dialog';
import { getItemId, useQueue } from './queue';

const signs: Record<NonNullable<Message['icon']>, ReactNode> = {
	warning: '!',
	error: <Icon icon={xIcon}/>,
	success: <Icon icon={checkIcon}/>,
	info: 'i',
	question: '?'
};

function MessageDialog({
	title,
	content,
	icon,
	buttons,
	focusIndex,
	onDismiss
}: Message) {
	const ref = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	const contentId = useId();
	const translate = useTranslate();
	const hasContent = content !== undefined && content !== null && content !== '';

	return (
		<OverlayDialog
			ref={ref}
			modal
			role='alertdialog'
			aria-labelledby={titleId}
			aria-describedby={hasContent ? contentId : undefined}
			className={styles.message}
			onEscape={() => onDismiss?.()}
			onOutsideClick={onDismiss}
		>
			{icon && <div aria-hidden='true' className={styles.icon} data-icon={icon}>{signs[icon]}</div>}
			<div id={titleId} className={styles.title}>{title}</div>
			{hasContent && (
				<div
					ref={watchOverflow}
					id={contentId}
					className={styles.content}
				>
					{content}
				</div>
			)}
			<div
				className={styles.actions}
				// Enter держат с тех пор, как им отправили форму
				onKeyDown={(event) => {
					if (event.key === 'Enter' && event.repeat) {
						event.preventDefault();
					}
				}}
			>
				{buttons.map(({ text, onClick }, index) => (
					<Button
						key={index}
						variant={index === 0 ? ButtonVariant.Primary : ButtonVariant.Base}
						autoFocus={index === focusIndex}
						onClick={onClick}
					>
						{typeof text === 'string' ? text : translate(text.key)}
					</Button>
				))}
			</div>
		</OverlayDialog>
	);
}

/** Длинный текст листают с клавиатуры: Chrome ставит фокус на прокрутку сам, Safari нет. Экран может стать ниже и потом. */
const watchOverflow = (element: HTMLElement | null) => {
	if (!element) {
		return;
	}

	const observer = new ResizeObserver(() => {
		if (element.scrollHeight > element.clientHeight) {
			element.tabIndex = 0;
		}
	});

	observer.observe(element);

	return () => {
		observer.disconnect();
	};
};

/** Показывает сообщения по одному. */
export function MessageOutlet() {
	const [message] = useQueue(messageQueue);

	return message && <MessageDialog key={getItemId(message)} {...message}/>;
}
