import '#styles/tokens.css';

import { composeStories } from '@storybook/react-vite';
import { beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import * as stories from './page.stories';

const { Base } = composeStories(stories);

const windowOf = (name: string) => page.getByRole('dialog', { name, exact: true });
const buttonOf = (name: string) => page.getByRole('button', { name, exact: true });
const confirm = page.getByRole('alertdialog');

beforeEach(async () => {
	applyTheme('classic');
	await page.viewport(1000, 700);
	await render(<Base/>);
});

const openFromMenu = async () => {
	await page.getByText('Анна', { exact: true }).click({ button: 'right' });
	await page.getByRole('menuitem', { name: 'Править' }).click();
	await expect.element(windowOf('Заявка 1')).toBeVisible();
};

test('Esc закрывает по одному слою: список стран, второе окно, сообщение, окно', async () => {
	await openFromMenu();

	const order = windowOf('Заявка 1');
	const country = order.getByRole('button', { name: /Россия/ });

	await country.click();
	await expect.element(page.getByRole('listbox')).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => page.getByRole('listbox').query()).toBeNull();
	await expect.element(order).toBeVisible();
	await expect.element(country).toHaveFocus();

	await buttonOf('Вечерний город').click();
	await expect.element(windowOf('Экскурсия')).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => windowOf('Экскурсия').query()).toBeNull();
	await expect.element(order).toBeVisible();
	await expect.element(buttonOf('Вечерний город')).toHaveFocus();

	await buttonOf('Сохранить').click();
	await expect.element(confirm).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => confirm.query()).toBeNull();
	await expect.element(order).toBeVisible();
	await expect.element(buttonOf('Сохранить')).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.poll(() => order.query()).toBeNull();
});

test('сохранение: второе окно меняет заявку, подтверждение закрывает окно, уведомление над страницей', async () => {
	await openFromMenu();
	await buttonOf('Вечерний город').click();
	await buttonOf('Старый порт').click();
	await expect.element(buttonOf('Старый порт')).toHaveFocus();

	await userEvent.keyboard('{Tab}{Enter}');
	await expect.element(confirm).toBeVisible();
	await userEvent.keyboard('{Enter}');
	await expect.element(page.getByText('Заявка сохранена', { exact: true })).toBeVisible();
	await expect.poll(() => windowOf('Заявка 1').query()).toBeNull();
	expect(page.getByText('Старый порт', { exact: true }).elements()).toHaveLength(2);
});

test('подсказку видно и при переходе клавишей Tab', async () => {
	await userEvent.tab();
	await expect.element(buttonOf('Действия').first()).toHaveFocus();
	await expect.element(page.getByRole('tooltip')).toHaveTextContent('Править или удалить');
});

test('с клавиатуры: меню кнопки, удаление, фокус после отказа возвращается на кнопку', async () => {
	const trigger = buttonOf('Действия').first();

	(trigger.element() as HTMLElement).focus();
	await userEvent.keyboard('{ArrowDown}');
	await expect.element(page.getByRole('menuitem', { name: 'Править' })).toHaveFocus();
	await userEvent.keyboard('{ArrowDown}{Enter}');
	await expect.element(confirm).toBeVisible();

	// фокус на «Отмена», поэтому Enter ничего не удаляет
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => confirm.query()).toBeNull();
	await expect.element(page.getByText('Анна', { exact: true })).toBeVisible();
	await expect.element(trigger).toHaveFocus();
});
