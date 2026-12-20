import type { ReactNode } from 'react';

import { type Message, messageQueue } from '#internal/message-queue';

export const DialogIcon = {
	Warning: 'warning',
	Error: 'error',
	Success: 'success',
	Info: 'info',
	Question: 'question'
} as const;

export type DialogIcon = typeof DialogIcon[keyof typeof DialogIcon];

interface DialogOptions {
	title: ReactNode;
	/** Текст или разметка React. Строка с HTML показывается как текст. */
	content?: ReactNode;
	icon?: DialogIcon | undefined;
	/**
	 * Закрывать по Esc и клику мимо.
	 * @default true
	 */
	dismissible?: boolean | undefined;
}

export interface AlertOptions extends DialogOptions {
	/** По умолчанию «ОК». */
	confirmText?: string | undefined;
}

export interface ConfirmOptions extends DialogOptions {
	/** По умолчанию «Да». */
	confirmText?: string | undefined;
	/** По умолчанию «Отмена». */
	cancelText?: string | undefined;
	/** Фокус на отмене: для того, что не вернуть. */
	focusCancel?: boolean | undefined;
}

export interface ChoiceOptions<T extends string | number> extends DialogOptions {
	/** Кнопки по порядку, первая главная. */
	choices: readonly { value: T; text: string }[];
}

/** Ставит сообщение в очередь и ждёт, пока его закроют. */
const show = <T>(
	{ title, content, icon, dismissible = true }: DialogOptions,
	dismissed: T,
	getRest: (close: (value: T) => void) => Pick<Message, 'buttons' | 'focusIndex'>
): Promise<T> => new Promise((resolve, reject) => {
	const close = (value: T) => {
		messageQueue.remove(message);
		resolve(value);
	};

	const dismiss = () => {
		close(dismissed);
	};

	const message: Message = {
		title,
		content,
		icon,
		...getRest(close),
		onDismiss: dismissible ? dismiss : undefined,
		drop: (error) => {
			if (error) {
				reject(error);
			}
			else {
				dismiss();
			}
		}
	};

	messageQueue.add(message);
});

/** Открытые и ждущие сообщения из одного текста. */
const alerts = new Map<string, Promise<void>>();

/** Сообщение с одной кнопкой. Завершается, когда его закрыли. */
export const showAlert = ({ confirmText, ...options }: AlertOptions): Promise<void> => {
	const { title, content, icon, dismissible = true } = options;
	const isText = typeof title === 'string' && (content === undefined || typeof content === 'string');
	const key = isText ? JSON.stringify([title, content, icon, dismissible, confirmText]) : null;
	const same = key === null ? undefined : alerts.get(key);

	if (same) {
		return same;
	}

	const promise = show<void>(
		options,
		undefined,
		(close) => ({
			buttons: [
				{
					text: confirmText ?? { key: 'ok' },
					onClick: () => {
						close();
					}
				}
			],
			focusIndex: 0
		})
	);

	if (key !== null) {
		const forget = () => {
			alerts.delete(key);
		};

		alerts.set(key, promise);
		promise.then(forget, forget);
	}

	return promise;
};

/** Вопрос с двумя кнопками. `true` только по кнопке подтверждения. */
export const showConfirm = ({ confirmText, cancelText, focusCancel = false, ...options }: ConfirmOptions): Promise<boolean> =>
	show(
		options,
		false,
		(close) => ({
			buttons: [
				{
					text: confirmText ?? { key: 'yes' },
					onClick: () => {
						close(true);
					}
				},
				{
					text: cancelText ?? { key: 'cancel' },
					onClick: () => {
						close(false);
					}
				}
			],
			focusIndex: focusCancel ? 1 : 0
		})
	);

/** Выбор из нескольких кнопок. `null`, если закрыли без выбора. */
export const showChoice = <T extends string | number>({ choices, ...options }: ChoiceOptions<T>): Promise<T | null> =>
	show<T | null>(
		options,
		null,
		(close) => ({
			buttons: choices.map(({ value, text }) => ({
				text,
				onClick: () => {
					close(value);
				}
			})),
			focusIndex: 0
		})
	);
