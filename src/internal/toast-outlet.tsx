import styles from './toast-outlet.module.scss';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '#components/icon';
import { checkCircleIcon, infoCircleIcon, warningTriangleIcon, xCircleIcon, xIcon } from '#icons';

import { useTranslate } from './kit-context';
import { getTopModal, subscribeLayers } from './layers';
import { getItemId, useQueue } from './queue';
import { type Toast, toastQueue } from './toast-queue';

const icons = {
	success: checkCircleIcon,
	error: xCircleIcon,
	warning: warningTriangleIcon,
	info: infoCircleIcon
};

/** Столько уведомление ещё видно, когда мышь или фокус ушли с него. */
const delayAfterLeave = 1000;

function ToastCard({
	kind,
	content,
	closeAt: initialCloseAt,
	close
}: Toast) {
	const translate = useTranslate();
	const [closeAt, setCloseAt] = useState(initialCloseAt);
	const [isHovered, setIsHovered] = useState(false);
	const [isFocused, setIsFocused] = useState(false);
	const isHeld = isHovered || isFocused;
	/** Откуда пришёл фокус: туда он и вернётся. */
	const previousRef = useRef<Element | null>(null);

	const leave = () => {
		setCloseAt((previous) => previous === null ? null : Date.now() + delayAfterLeave);
	};

	useEffect(
		() => {
			if (closeAt === null || isHeld) {
				return;
			}

			const timer = setTimeout(close, closeAt - Date.now());

			return () => {
				clearTimeout(timer);
			};
		},
		[closeAt, isHeld, close]
	);

	return (
		<div
			className={styles.toast}
			data-kind={kind}
			onPointerEnter={() => {
				setIsHovered(true);
			}}
			onPointerLeave={() => {
				setIsHovered(false);
				leave();
			}}
			onFocus={({ currentTarget, relatedTarget }) => {
				if (!currentTarget.contains(relatedTarget)) {
					previousRef.current = relatedTarget;
					setIsFocused(true);
				}
			}}
			onBlur={({ currentTarget, relatedTarget }) => {
				if (!currentTarget.contains(relatedTarget)) {
					setIsFocused(false);
					leave();
				}
			}}
			// крестик и ссылка внутри тоже приходят сюда
			onClick={(event) => {
				const { currentTarget } = event;

				event.stopPropagation();

				if (currentTarget.contains(document.activeElement) && previousRef.current instanceof HTMLElement) {
					previousRef.current.focus({ preventScroll: true });
				}

				close();
			}}
		>
			<Icon icon={icons[kind]} className={styles.icon}/>
			<div className={styles.content}>{content}</div>
			<button type='button' className={styles.close} aria-label={translate('close')}>
				<Icon icon={xIcon}/>
			</button>
		</div>
	);
}

/**
 * Место для уведомлений. Создаётся не через React: его переставляют внутрь верхнего модального окна,
 * вне которого ничего не нажать, а React при таком переезде создал бы уведомления заново.
 */
const createHost = () => {
	const host = document.createElement('div');

	host.className = styles.host ?? '';
	host.popover = 'manual';
	// скринридер читает то, что здесь появилось
	host.ariaLive = 'polite';

	return host;
};

/** Показывает уведомления поверх всего. */
export function ToastOutlet() {
	const toasts = useQueue(toastQueue);
	const [host] = useState(() => typeof document === 'undefined' ? null : createHost());

	useEffect(
		() => {
			if (!host) {
				return;
			}

			let isMounted = true;

			/** Верхний слой браузера складывается по порядку показа, поэтому после каждого окна и меню показываем заново. */
			const raise = () => {
				const parent = getTopModal() ?? document.body;

				if (!isMounted) {
					return;
				}

				if (host.parentElement !== parent) {
					parent.append(host);
				}

				if (host.matches(':popover-open')) {
					host.hidePopover();
				}

				host.showPopover();
			};

			raise();

			// слой объявляют раньше, чем браузер покажет само окно
			const unsubscribe = subscribeLayers(() => {
				queueMicrotask(raise);
			});

			return () => {
				isMounted = false;
				unsubscribe();
				host.remove();
			};
		},
		[host]
	);

	return host && createPortal(toasts.map((toast) => <ToastCard key={getItemId(toast)} {...toast}/>), host);
}
