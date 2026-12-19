import '#styles/tokens.css';

import { type CSSProperties, type KeyboardEvent, type ReactNode, StrictMode, useRef, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { getTopModal, openLayer, subscribeLayers } from './layers';
import { Popup, type PopupCloseReason } from './popup';

const anchor = () => page.getByTestId('anchor').element() as HTMLButtonElement;
const popup = () => page.getByTestId('content').element().parentElement as HTMLElement;
const search = () => page.getByRole('textbox').element();

interface ExampleProps {
	onClose?: (reason: PopupCloseReason) => void;
	width?: number;
	children?: ReactNode;
}

/** Кнопка и панель под ней, панель открыта всё время. */
function Example({ onClose = () => undefined, width = 200, children }: ExampleProps) {
	const anchorRef = useRef<HTMLButtonElement>(null);

	return (
		<>
			<button ref={anchorRef} type='button' data-testid='anchor' style={{ width: 80, height: 30 }}>Открыть</button>
			<Popup anchor={anchorRef} onClose={onClose}>
				<div data-testid='content' style={{ width, height: 100 }}>
					<input/>
					{children}
				</div>
			</Popup>
		</>
	);
}

const place = (style: CSSProperties, children: ReactNode) => (
	<div data-testid='place' style={{ position: 'fixed', top: 40, left: 20, width: 120, ...style }}>{children}</div>
);

beforeEach(() => {
	applyTheme('classic');
});

test('стоит под якорем, от левого края', async () => {
	await render(place({}, <Example/>));

	await expect.poll(() => popup().getBoundingClientRect().top).toBe(anchor().getBoundingClientRect().bottom);
	expect(popup().getBoundingClientRect().left).toBe(anchor().getBoundingClientRect().left);
});

test('у нижнего края окна встаёт над якорем', async () => {
	await render(place({ top: window.innerHeight - 40 }, <Example/>));

	await expect.poll(() => popup().getBoundingClientRect().bottom).toBe(anchor().getBoundingClientRect().top);
});

test('у правого края окна выравнивается по правому краю якоря', async () => {
	await render(place({ left: window.innerWidth - 90 }, <Example/>));

	await expect.poll(() => popup().getBoundingClientRect().right).toBe(anchor().getBoundingClientRect().right);
});

test('широкая панель сдвигается, но не выходит за край окна', async () => {
	const windowWidth = document.documentElement.clientWidth;

	await render(place({ left: 100 }, <Example width={windowWidth - 20}/>));

	await expect.poll(() => popup().getBoundingClientRect().right).toBe(windowWidth);
	expect(popup().getBoundingClientRect().left).toBeGreaterThanOrEqual(0);
});

test('видна поверх родителя, который обрезает содержимое и сдвинут', async () => {
	await render(place({ height: 35, overflow: 'hidden', transform: 'translateX(10px)' }, <Example/>));

	await expect.poll(() => popup().getBoundingClientRect().top).toBe(anchor().getBoundingClientRect().bottom);

	const { left, bottom } = popup().getBoundingClientRect();

	expect(left).toBe(30);
	expect(popup().contains(document.elementFromPoint(left + 150, bottom - 5))).toBe(true);
});

test('остаётся у якоря при прокрутке родителя', async () => {
	await render(place({ height: 100, overflow: 'auto' }, <div style={{ height: 600, paddingTop: 60 }}><Example/></div>));

	const before = anchor().getBoundingClientRect().bottom;

	await expect.poll(() => popup().getBoundingClientRect().top).toBe(before);

	page.getByTestId('place').element().scrollTop = 40;
	await expect.poll(() => popup().getBoundingClientRect().top).toBe(before - 40);
});

test('клик мимо закрывает, клик по якорю и внутри панели нет', async () => {
	const onClose = vi.fn();

	await render(
		<>
			<button type='button' style={{ position: 'fixed', top: 300 }}>Мимо</button>
			{place({}, <Example onClose={onClose}><button type='button'>Внутри</button></Example>)}
		</>
	);
	await page.getByText('Внутри').click();
	await page.getByTestId('anchor').click();
	expect(onClose).not.toHaveBeenCalled();

	await page.getByText('Мимо').click();
	expect(onClose.mock.calls).toEqual([['outside']]);
});

test('Esc закрывает только панель: диалог вокруг неё остаётся открытым', async () => {
	const onClose = vi.fn();
	const onKeyDown = vi.fn((event: KeyboardEvent) => event.key);

	await render(
		<dialog
			ref={(dialog) => {
				dialog?.showModal();
			}}
			onKeyDown={onKeyDown}
		>
			<Example onClose={onClose}/>
		</dialog>
	);
	(search() as HTMLElement).focus();
	await userEvent.keyboard('{Escape}');

	expect(onClose.mock.calls).toEqual([['escape']]);
	expect(onKeyDown).not.toHaveBeenCalled();
	await expect.element(page.getByRole('dialog')).toBeVisible();
});

test('Esc, который отменяет слово в IME, панель не закрывает', async () => {
	const onClose = vi.fn();

	await render(<Example onClose={onClose}/>);
	search().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }));

	expect(onClose).not.toHaveBeenCalled();
});

test('Tab закрывает, фокус идёт дальше по странице', async () => {
	const onClose = vi.fn();

	function Closing() {
		const [isOpen, setIsOpen] = useState(true);

		return isOpen && (
			<Example
				onClose={(reason) => {
					onClose(reason);
					setIsOpen(false);
				}}
			/>
		);
	}

	await render(<><Closing/><button type='button'>Дальше</button></>);
	(search() as HTMLElement).focus();
	await userEvent.tab();

	expect(onClose.mock.calls).toEqual([['tab']]);
	expect(document.activeElement).toBe(page.getByText('Дальше').element());
});

test('вызывает onClose с последней перерисовки', async () => {
	const first = vi.fn();
	const second = vi.fn();
	const screen = await render(<Example onClose={first}/>);

	await screen.rerender(<Example onClose={second}/>);
	(search() as HTMLElement).focus();
	await userEvent.keyboard('{Escape}');

	expect(first).not.toHaveBeenCalled();
	expect(second).toHaveBeenCalledOnce();
});

test('в StrictMode открывается', async () => {
	await render(<StrictMode><Example/></StrictMode>);

	expect(popup().matches(':popover-open')).toBe(true);
});

test('вид задают токены панели', async () => {
	await render(<Example/>);

	const { backgroundColor, borderColor, boxShadow, color, margin } = getComputedStyle(popup());

	expect([backgroundColor, borderColor, color, margin]).toEqual(['rgb(236, 238, 243)', 'rgb(63, 126, 163)', 'rgb(0, 63, 89)', '0px']);
	expect(boxShadow).toBe('rgba(0, 0, 0, 0.15) 0px 8px 16px 0px');
});

/** Окно, каким его видят слои: Esc берёт, только если в нём фокус. */
const openWindow = (onEscape = vi.fn()) => ({ onEscape, close: openLayer({ takesEscape: () => false, onEscape }) });

test('Esc закрывает верхнюю панель, по одной за нажатие', async () => {
	const onClose = vi.fn();

	function Panels() {
		const [names, setNames] = useState(['нижняя', 'верхняя']);

		return names.map((name) => (
			<Popup
				key={name}
				anchor={{ x: 10, y: 10 }}
				onClose={(reason) => {
					onClose(name, reason);
					setNames((previous) => previous.filter((other) => other !== name));
				}}
			>
				{name}
			</Popup>
		));
	}

	await render(<Panels/>);
	await userEvent.keyboard('{Escape}');
	expect(onClose.mock.calls).toEqual([['верхняя', 'escape']]);

	await userEvent.keyboard('{Escape}');
	expect(onClose.mock.calls).toEqual([['верхняя', 'escape'], ['нижняя', 'escape']]);
});

test('открытое окно закрывает панели под собой, другая панель нет', async () => {
	const onClose = vi.fn();
	const screen = await render(<Example onClose={onClose}/>);

	await screen.rerender(<><Example onClose={onClose}/><Popup anchor={{ x: 0, y: 0 }} onClose={vi.fn()}>Другая</Popup></>);
	expect(onClose).not.toHaveBeenCalled();

	const { close } = openWindow();

	expect(onClose.mock.calls).toEqual([['covered']]);
	close();
});

test('окно без фокуса Esc не берёт: нажатие достаётся странице', async () => {
	const onKeyDown = vi.fn();
	const { onEscape, close } = openWindow();

	document.addEventListener('keydown', onKeyDown, { once: true });
	await userEvent.keyboard('{Escape}');
	close();

	expect(onEscape).not.toHaveBeenCalled();
	expect(onKeyDown).toHaveBeenCalledOnce();
});

test('верхнее модальное окно: последнее из открытых', () => {
	const open = (modal?: HTMLDialogElement) => openLayer({ takesEscape: () => true, onEscape: vi.fn(), modal });
	const [first, second] = [document.createElement('dialog'), document.createElement('dialog')];
	const changes = vi.fn();
	const unsubscribe = subscribeLayers(changes);
	const closers = [open(first), open(second), open()];

	expect(getTopModal()).toBe(second);

	closers[1]?.();
	expect(getTopModal()).toBe(first);

	closers[0]?.();
	closers[2]?.();
	unsubscribe();
	expect(getTopModal()).toBeNull();
	expect(changes).toHaveBeenCalledTimes(6);
});

test('у точки встаёт от неё вниз и вправо, у края окна разворачивается', async () => {
	const content = <div data-testid='content' style={{ width: 100, height: 80 }}/>;
	const corner = { x: window.innerWidth - 5, y: window.innerHeight - 5 };
	const screen = await render(<Popup anchor={{ x: 30, y: 40 }} onClose={vi.fn()}>{content}</Popup>);

	await expect.poll(() => popup().getBoundingClientRect().top).toBe(40);
	expect(popup().getBoundingClientRect().left).toBe(30);

	await screen.rerender(<Popup anchor={corner} onClose={vi.fn()}>{content}</Popup>);
	await expect.poll(() => popup().getBoundingClientRect().bottom).toBe(corner.y);
	expect(popup().getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
});

test('не выше места, которое осталось на экране', async () => {
	await render(
		<Popup anchor={{ x: 0, y: 100 }} onClose={vi.fn()}>
			<div data-testid='content' style={{ width: 100, height: 5000 }}/>
		</Popup>
	);

	await expect.poll(() => popup().getBoundingClientRect().bottom).toBe(window.innerHeight);
	expect(popup().getBoundingClientRect().top).toBe(100);
});

test('панель из панели остаётся сверху, когда у нижней сменилась точка', async () => {
	const panels = (x: number) => (
		<Popup anchor={{ x, y: 0 }} onClose={vi.fn()}>
			<div style={{ width: 200, height: 200 }}>Нижняя</div>
			<Popup anchor={{ x: 50, y: 50 }} onClose={vi.fn()}>Верхняя</Popup>
		</Popup>
	);
	const screen = await render(panels(0));

	await expect.poll(() => document.elementFromPoint(60, 60)?.textContent).toBe('Верхняя');
	await screen.rerender(panels(5));
	await expect.poll(() => page.getByText('Нижняя').element().getBoundingClientRect().left).toBeGreaterThanOrEqual(5);

	expect(document.elementFromPoint(60, 60)?.textContent).toBe('Верхняя');
});

test('клик внутри панели не доходит до того, в чём стоит кнопка', async () => {
	const onRowClick = vi.fn();
	const onClick = vi.fn();

	await render(
		<div onClick={onRowClick}>
			<Example><button type='button' onClick={onClick}>Внутри</button></Example>
		</div>
	);
	await page.getByText('Внутри').click();

	expect(onClick).toHaveBeenCalledOnce();
	expect(onRowClick).not.toHaveBeenCalled();
});
