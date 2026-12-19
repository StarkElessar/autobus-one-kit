import '#styles/tokens.css';

import { type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { DropDownButton } from '#components/drop-down-button';
import { Menu } from '#components/menu';
import { applyTheme } from '#storybook/themes';

import { ContextMenu } from './index';

const menu = () => page.getByRole('menu');
const item = () => page.getByRole('menuitem');
const card = () => page.getByTestId('card');
const items = <Menu.Item>Править</Menu.Item>;

const cardOf = (children?: ReactNode) => (
	<div data-testid='card' style={{ width: 300, height: 200 }}>{children}</div>
);

const rightClick = (x: number, y: number) => userEvent.click(card(), { button: 'right', position: { x, y } });

const getCorner = () => {
	const { left, top } = menu().element().parentElement?.getBoundingClientRect() ?? new DOMRect();

	return [left, top];
};

/** Что осталось от события для браузера: `true`, если его меню не появится. */
const isBrowserMenuPrevented = (target: Element) =>
	!target.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));

const openByKeyboard = async (focused: HTMLElement, key: string) => {
	focused.focus();
	await userEvent.keyboard(key);

	// на Mac браузер после этих клавиш события не присылает, на Linux и Windows присылает сам
	if (!menu().query()) {
		isBrowserMenuPrevented(focused);
	}

	await expect.element(item()).toHaveFocus();
};

beforeEach(() => {
	applyTheme('classic');
	document.body.style.margin = '0';
});

test('CX-1: правая кнопка открывает меню у курсора, второй раз переносит его', async () => {
	await render(<ContextMenu items={items} aria-label='Карточка'>{cardOf()}</ContextMenu>);
	await rightClick(50, 40);
	await expect.element(menu()).toHaveAccessibleName('Карточка');
	expect(document.activeElement).toBe(menu().element());
	await expect.poll(getCorner).toEqual([50, 40]);

	await rightClick(200, 150);
	await expect.poll(getCorner).toEqual([200, 150]);
	expect(menu().elements()).toHaveLength(1);
});

test('CX-1: меню браузера не появляется ни над областью, ни над самим меню', async () => {
	await render(<ContextMenu items={items}>{cardOf()}</ContextMenu>);
	expect(isBrowserMenuPrevented(card().element())).toBe(true);

	await expect.element(menu()).toBeVisible();
	expect(isBrowserMenuPrevented(item().element())).toBe(true);
	expect(menu().elements()).toHaveLength(1);
});

test.each(['{ContextMenu}', '{Shift>}{F10}{/Shift}'])('CX-1: после клавиши «%s» выделен первый пункт', async (key) => {
	await render(<ContextMenu items={items}>{cardOf(<button type='button'>Внутри</button>)}</ContextMenu>);

	const button = page.getByRole('button').element() as HTMLElement;

	await openByKeyboard(button, key);
	await userEvent.keyboard('{Escape}');
	expect(document.activeElement).toBe(button);
});

test('CX-1: после клавиатуры мышь открывает без выделения', async () => {
	await render(<ContextMenu items={items}>{cardOf(<button type='button'>Внутри</button>)}</ContextMenu>);
	await openByKeyboard(page.getByRole('button').element() as HTMLElement, '{Shift>}{F10}{/Shift}');
	await userEvent.keyboard('{Escape}');
	await rightClick(150, 150);

	expect(document.activeElement).toBe(menu().element());
});

test('CX-2: onOpen узнаёт, по чему кликнули, и успевает сменить пункты', async () => {
	function Rows() {
		const [row, setRow] = useState('');

		return (
			<ContextMenu
				items={() => <Menu.Item>{row}</Menu.Item>}
				onOpen={({ target }) => {
					setRow((target as Element).textContent);
				}}
			>
				{cardOf(<p>Рейс 7</p>)}
			</ContextMenu>
		);
	}

	await render(<Rows/>);
	await userEvent.click(page.getByText('Рейс 7'), { button: 'right' });

	await expect.element(item()).toHaveTextContent('Рейс 7');
});

test('CX-2: отменённое событие не открывает никакое меню', async () => {
	await render(
		<ContextMenu
			items={items}
			onOpen={(event) => {
				event.preventDefault();
			}}
		>
			{cardOf()}
		</ContextMenu>
	);

	expect(isBrowserMenuPrevented(card().element())).toBe(true);
	await rightClick(50, 40);
	expect(menu().query()).toBeNull();
});

test('CX-3: окно и панель из области к ней не относятся', async () => {
	const onOpen = vi.fn();

	await render(
		<ContextMenu items={items} onOpen={onOpen}>
			{cardOf(
				<>
					<dialog open>В окне</dialog>
					{createPortal(<p>В портале</p>, document.body)}
					<DropDownButton items={<Menu.Item>Акт</Menu.Item>}>Создать</DropDownButton>
				</>
			)}
		</ContextMenu>
	);
	await page.getByRole('button').click();

	for (const text of ['В окне', 'В портале', 'Акт']) {
		isBrowserMenuPrevented(page.getByText(text).element());
	}

	expect(onOpen).not.toHaveBeenCalled();
});

test('CX-3: область внутри окна работает', async () => {
	await render(<dialog open><ContextMenu items={items}>{cardOf()}</ContextMenu></dialog>);
	await rightClick(50, 40);

	await expect.element(menu()).toBeVisible();
});

test('CX-3: вложенная область открывает только своё меню', async () => {
	const onOpen = vi.fn();

	await render(
		<ContextMenu items={<Menu.Item>Вся карточка</Menu.Item>} onOpen={onOpen}>
			<ContextMenu items={items}>{cardOf()}</ContextMenu>
		</ContextMenu>
	);
	await rightClick(50, 40);

	await expect.element(item()).toHaveTextContent('Править');
	expect(onOpen).not.toHaveBeenCalled();
});

test('прокрутка внутри области закрывает меню: строка, по которой кликнули, уехала', async () => {
	await render(
		<ContextMenu items={items}>
			<div data-testid='card' style={{ height: 100, overflow: 'auto' }}><p style={{ height: 500 }}>Строки</p></div>
		</ContextMenu>
	);
	await rightClick(50, 40);
	card().element().scrollTo(0, 30);

	await expect.poll(() => menu().query()).toBeNull();
});
