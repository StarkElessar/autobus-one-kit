import '#styles/tokens.css';

import { type CSSProperties, type KeyboardEvent, type ReactNode, StrictMode, useRef, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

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
			<Popup anchorRef={anchorRef} onClose={onClose}>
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
