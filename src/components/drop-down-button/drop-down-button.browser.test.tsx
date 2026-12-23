import '#styles/tokens.css';

import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Menu } from '#components/menu';
import { saveIcon } from '#icons';
import { touch } from '#internal/touch-test-utils';
import { applyTheme } from '#storybook/themes';

import { DropDownButton } from './index';

const trigger = () => page.getByRole('button');
const menu = () => page.getByRole('menu');
const items = <Menu.Item>Акт</Menu.Item>;

beforeEach(() => {
	applyTheme('classic');
});

test('DB-1: клик открывает и закрывает', async () => {
	await render(<DropDownButton items={items}>Создать</DropDownButton>);
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');

	await trigger().click();
	await expect.element(menu()).toBeVisible();
	await expect.element(menu()).toHaveAccessibleName('Создать');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');

	await trigger().click();
	expect(menu().query()).toBeNull();
});

test('DB-1: меню под кнопкой и не уже её', async () => {
	await render(<DropDownButton items={items} style={{ width: 300 }}>Создать</DropDownButton>);
	await trigger().click();

	const popup = () => menu().element().parentElement?.getBoundingClientRect();
	const { left, bottom, width } = trigger().element().getBoundingClientRect();

	await expect.poll(() => popup()?.top).toBe(bottom);
	expect([popup()?.left, popup()?.width]).toEqual([left, width]);
});

test.each(['{ArrowDown}', '{Enter}', ' '])('DB-2: клавиша «%s» открывает и ставит на первый пункт', async (key) => {
	await render(<DropDownButton items={items}>Создать</DropDownButton>);
	(trigger().element() as HTMLElement).focus();
	await userEvent.keyboard(key);

	await expect.element(page.getByRole('menuitem')).toHaveFocus();
});

test('DB-3: стрелка справа от текста, есть и у кнопки с одной иконкой', async () => {
	await render(
		<>
			<DropDownButton items={items}>Создать</DropDownButton>
			<DropDownButton items={items} icon={saveIcon} aria-label='Ещё'/>
		</>
	);

	const [text, icon] = trigger().elements();

	expect(text?.lastElementChild?.tagName).toBe('svg');
	expect(icon?.querySelectorAll('svg')).toHaveLength(2);
});

test('страница отменяет открытие в onClick', async () => {
	const onClick = vi.fn((event: { preventDefault: () => void }) => {
		event.preventDefault();
	});

	await render(<DropDownButton items={items} onClick={onClick}>Создать</DropDownButton>);
	await trigger().click();

	expect(onClick).toHaveBeenCalledOnce();
	expect(menu().query()).toBeNull();
});

test('items функцией вызывается, когда меню открыто', async () => {
	const getItems = vi.fn(() => items);

	await render(<DropDownButton items={getItems}>Создать</DropDownButton>);
	expect(getItems).not.toHaveBeenCalled();

	await trigger().click();
	await expect.element(page.getByRole('menuitem')).toHaveTextContent('Акт');
});

test('кнопка стала недоступной: меню закрылось и само не откроется', async () => {
	const screen = await render(<DropDownButton items={items}>Создать</DropDownButton>);

	await trigger().click();
	await screen.rerender(<DropDownButton items={items} disabled>Создать</DropDownButton>);
	expect(menu().query()).toBeNull();

	await screen.rerender(<DropDownButton items={items}>Создать</DropDownButton>);
	expect(menu().query()).toBeNull();
});

test('DB-4: с keepsFocus меню, открытое пальцем, оставляет фокус на странице', async () => {
	const onSelect = vi.fn();
	await render(
		<>
			<input aria-label='Имя'/>
			<DropDownButton keepsFocus items={<Menu.Item onSelect={onSelect}>Акт</Menu.Item>}>Создать</DropDownButton>
		</>
	);
	const input = page.getByRole('textbox').element() as HTMLElement;
	input.focus();
	touch(trigger().element());
	await expect.element(menu()).toBeVisible();
	expect(document.activeElement).toBe(input);

	touch(page.getByRole('menuitem').element());
	expect(document.activeElement).toBe(input);
	expect(onSelect).toHaveBeenCalledOnce();
	await expect.element(menu()).not.toBeInTheDocument();
});

test.each([[true, 'mouse'], [false, 'touch']])('DB-4: keepsFocus %s, %s: фокус переходит в меню', async (keepsFocus, pointerType) => {
	await render(<DropDownButton keepsFocus={keepsFocus} items={items}>Создать</DropDownButton>);
	touch(trigger().element(), pointerType);
	await expect.element(menu()).toHaveFocus();
});
