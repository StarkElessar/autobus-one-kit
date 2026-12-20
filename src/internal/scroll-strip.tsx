import styles from './scroll-strip.module.scss';

import cn from 'classnames';
import { type ComponentPropsWithRef, useLayoutEffect, useRef, useState } from 'react';

import { Icon } from '#components/icon';
import { chevronLeftIcon, chevronRightIcon } from '#icons';

/** Где сейчас полоса. `None`: всё поместилось, прокручивать нечего. */
const ScrollPosition = {
	None: 'none',
	Start: 'start',
	Middle: 'middle',
	End: 'end'
} as const;

type ScrollPosition = typeof ScrollPosition[keyof typeof ScrollPosition];

const activeSelector = '[aria-selected="true"], [aria-current]';

const getPosition = (strip: HTMLElement, scroller: HTMLElement): ScrollPosition => {
	const { scrollLeft, scrollWidth, clientWidth } = scroller;

	// сравниваем со всей полосой: стрелки сами отнимают место, и на границе они бы мигали
	if (scrollWidth <= strip.clientWidth) {
		return ScrollPosition.None;
	}

	if (scrollLeft <= 0) {
		return ScrollPosition.Start;
	}

	// при масштабе страницы прокрутка бывает дробной
	return scrollLeft + clientWidth >= scrollWidth - 1 ? ScrollPosition.End : ScrollPosition.Middle;
};

const isShown = (scroller: HTMLElement, element: Element | null) => {
	const outer = scroller.getBoundingClientRect();
	const inner = element?.getBoundingClientRect();

	// запас на дробную прокрутку
	return inner !== undefined && inner.left >= outer.left - 1 && inner.right <= outer.right + 1;
};

/** Прокручивает только полосу: `scrollIntoView` сдвинул бы и страницу. */
const reveal = (scroller: HTMLElement | null, element: Element | null | undefined) => {
	if (!scroller || !element) {
		return;
	}

	const outer = scroller.getBoundingClientRect();
	const { left, right } = element.getBoundingClientRect();

	if (left < outer.left) {
		scroller.scrollLeft -= outer.left - left;
	}
	else if (right > outer.right) {
		scroller.scrollLeft += right - outer.right;
	}
};

/** Элементы в одну строку. Не поместились: по краям появляются стрелки. */
export function ScrollStrip({
	className,
	children,
	...rest
}: Omit<ComponentPropsWithRef<'div'>, 'ref'>) {
	const stripRef = useRef<HTMLDivElement>(null);
	const scrollerRef = useRef<HTMLDivElement>(null);
	const activeRef = useRef<Element>(null);
	/** Выбранное на виду. Если нет, полосу прокрутил пользователь. */
	const isActiveShownRef = useRef(true);
	const [position, setPosition] = useState<ScrollPosition>(ScrollPosition.None);
	const hasArrows = position !== ScrollPosition.None;

	const measure = () => {
		if (stripRef.current && scrollerRef.current) {
			setPosition(getPosition(stripRef.current, scrollerRef.current));
			isActiveShownRef.current = isShown(scrollerRef.current, activeRef.current);
		}
	};

	const renderArrow = (direction: -1 | 1) => hasArrows && (
		<button
			type='button'
			// с клавиатуры полосу двигает сам фокус
			tabIndex={-1}
			aria-hidden
			// не disabled: нажатие на такую кнопку забрало бы фокус, и остановить это нельзя
			aria-disabled={position === (direction === -1 ? ScrollPosition.Start : ScrollPosition.End) || undefined}
			className={styles.arrow}
			onMouseDown={(event) => {
				// фокус остаётся там, где был
				event.preventDefault();
			}}
			onClick={() => {
				scrollerRef.current?.scrollBy({ left: direction * scrollerRef.current.clientWidth * 0.8 });
			}}
		>
			<Icon icon={direction === -1 ? chevronLeftIcon : chevronRightIcon}/>
		</button>
	);

	useLayoutEffect(
		() => {
			const strip = stripRef.current;
			const scroller = scrollerRef.current;
			const content = scroller?.firstElementChild;

			if (!strip || !scroller || !content) {
				return;
			}

			const observer = new ResizeObserver((entries) => {
				setPosition(getPosition(strip, scroller));

				// выросла подпись слева от выбранного, а Safari при этом прокрутку не поправляет
				if (isActiveShownRef.current || entries.some(({ target }) => target === strip)) {
					reveal(scroller, activeRef.current);
				}
			});

			setPosition(getPosition(strip, scroller));
			observer.observe(strip);
			observer.observe(content);

			return () => {
				observer.disconnect();
			};
		},
		[]
	);

	// выбранное могло смениться при любой отрисовке, а прокрученное пользователем остаётся на месте
	useLayoutEffect(() => {
		const scroller = scrollerRef.current;
		// текущая страница бывает и в открытом меню, а оно лежит внутри полосы
		const active = [...scroller?.querySelectorAll(activeSelector) ?? []]
			.find((element) => !scroller?.contains(element.closest('[popover]'))) ?? null;

		if (active !== activeRef.current) {
			activeRef.current = active;
			reveal(scroller, active);
		}
	});

	useLayoutEffect(
		() => {
			if (hasArrows) {
				reveal(scrollerRef.current, activeRef.current);
			}
		},
		[hasArrows]
	);

	return (
		<div
			{...rest}
			ref={stripRef}
			className={cn(styles.root, className)}
		>
			{renderArrow(-1)}
			{/* иначе Chromium сам сделает полосу остановкой Tab, если внутри других нет */}
			<div
				ref={scrollerRef}
				tabIndex={-1}
				className={styles.scroller}
				onScroll={measure}
			>
				<div className={styles.content}>{children}</div>
			</div>
			{renderArrow(1)}
		</div>
	);
}
