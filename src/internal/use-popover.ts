import { arrow, autoUpdate, computePosition, flip, offset, type Placement, shift, size } from '@floating-ui/dom';
import { type RefObject, useLayoutEffect, useState } from 'react';

/** Где стоит панель: у элемента или у точки окна, например под курсором. */
export type PopoverAnchor = RefObject<HTMLElement | null> | { x: number; y: number };

interface PopoverOptions {
	/** Если места нет, встаёт с другой стороны. */
	placement: Placement;
	/** Чью ширину занять: самого якоря или рамки, в которой он лежит. Под ней панель и встаёт. */
	fit?: 'anchor' | 'frame' | undefined;
	/** Стрелка между панелью и якорем. На какой стороне панели ей быть, говорит атрибут `data-side`. */
	arrowRef?: RefObject<HTMLElement | null> | undefined;
}

/** Показывает элемент с `popover='manual'` в верхнем слое браузера и держит его у якоря. */
export function usePopover(
	popupRef: RefObject<HTMLElement | null>,
	anchor: PopoverAnchor,
	{ placement, fit, arrowRef }: PopoverOptions
): { isShown: boolean } {
	const [isShown, setIsShown] = useState(false);

	// показываем один раз: повторный показ поднял бы панель над теми, что открылись из неё
	useLayoutEffect(
		() => {
			const popup = popupRef.current;

			popup?.showPopover();
			// только теперь: в скрытой панели список не прокрутить, а поиск не примет фокус
			// eslint-disable-next-line react-hooks/set-state-in-effect -- показывает браузер, раньше этой строки панели на экране нет
			setIsShown(true);

			return () => {
				popup?.hidePopover();
			};
		},
		[popupRef]
	);

	useLayoutEffect(
		() => {
			const popup = popupRef.current;
			const element = 'current' in anchor ? anchor.current : null;
			const frame = fit === 'frame' ? element?.parentElement : fit && element;
			const place = 'current' in anchor ? frame ?? element : { getBoundingClientRect: () => new DOMRect(anchor.x, anchor.y) };

			if (!popup || !place) {
				return;
			}

			const pointer = arrowRef?.current;

			return autoUpdate(
				place,
				popup,
				() => {
					// якорь убрали со страницы, а панель ещё нужна: остаётся, где стояла
					if (element?.isConnected === false) {
						return;
					}

					const { width } = place.getBoundingClientRect();

					// меню не уже своей кнопки, но бывает шире
					popup.style.setProperty('--popup-anchor-width', `${String(width)}px`);

					if (frame) {
						popup.style.inlineSize = `${String(width)}px`;
					}

					void computePosition(place, popup, {
						strategy: 'fixed',
						placement,
						middleware: [
							// стрелка это квадрат, видна только половина
							offset((pointer?.getBoundingClientRect().height ?? 0) / 2),
							flip(),
							// сбоку нет места ни справа, ни слева: лучше закрыть часть якоря, чем уйти за экран
							shift({ crossAxis: /^(left|right)/.test(placement) }),
							pointer && arrow({ element: pointer }),
							size({
								apply: ({ availableHeight }) => {
									const height = `${String(Math.max(0, availableHeight))}px`;

									popup.style.maxBlockSize = `min(${height}, var(--popup-max-height, 100dvh))`;
								}
							})
						]
					}).then(({ x, y, placement: actual, middlewareData }) => {
						popup.style.left = `${String(x)}px`;
						popup.style.top = `${String(y)}px`;
						popup.dataset.side = actual.split('-')[0];

						if (pointer && middlewareData.arrow) {
							const { x: left, y: top } = middlewareData.arrow;

							pointer.style.left = left === undefined ? '' : `${String(left)}px`;
							pointer.style.top = top === undefined ? '' : `${String(top)}px`;
						}
					});
				}
			);
		},
		[popupRef, anchor, placement, fit, arrowRef]
	);

	return { isShown };
}
