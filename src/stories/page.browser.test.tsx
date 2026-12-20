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

test('период в фильтре оставляет заявки с этими датами', async () => {
	const start = page.getByRole('group', { name: 'Даты выезда' }).getByRole('textbox', { name: 'Начало' });

	await buttonOf('Поиск').click();
	await start.fill('21.12.2026');
	await userEvent.keyboard('{Enter}');
	await expect.element(page.getByText('Анна', { exact: true })).not.toBeInTheDocument();
	await expect.element(page.getByText('Борис', { exact: true })).toBeVisible();
});

test('дата в окне заявки: Esc закрывает календарь, потом окно', async () => {
	await openFromMenu();

	const order = windowOf('Заявка 1');
	const departure = order.getByRole('textbox', { name: 'Выезд' });

	await departure.click();
	await page.getByRole('gridcell').getByRole('button', { name: /22 декабря 2026/ }).click();
	await expect.element(departure).toHaveValue('22.12.2026 18:30');
	await departure.click();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => page.getByRole('grid').query()).toBeNull();
	await expect.element(order).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => order.query()).toBeNull();
});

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

test('списки в окне: Esc закрывает только список, Enter выбирает и форму не отправляет', async () => {
	await openFromMenu();

	const order = windowOf('Заявка 1');
	const manager = order.getByRole('combobox', { name: 'Менеджер' });
	const address = order.getByRole('combobox', { name: 'Посадка' });

	await manager.fill('дар');
	await expect.element(page.getByRole('option', { name: 'Дарья Жукова' })).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => page.getByRole('listbox').query()).toBeNull();
	await expect.element(manager).toHaveValue('Вера Дёмина');
	await manager.fill('дар');
	await userEvent.keyboard('{Enter}');
	await expect.element(manager).toHaveValue('Дарья Жукова');

	await order.getByRole('combobox', { name: 'Состояние' }).click();
	await page.getByRole('option', { name: 'Отменена' }).click();
	await expect.element(order.getByRole('combobox', { name: 'Состояние' })).toHaveTextContent('Отменена');

	await address.fill('сад');
	await userEvent.keyboard('{ArrowDown}{Enter}');
	await expect.element(address).toHaveValue('Садовая улица, 3');
	await expect.element(order).toBeVisible();
	expect(confirm.query()).toBeNull();
});

test('фильтр: «Все», несколько экскурсий, менеджер', async () => {
	await buttonOf('Поиск').click();

	const filter = page.getByRole('combobox', { name: 'Экскурсии' });

	await filter.click();
	await page.getByRole('option', { name: 'Вечерний город' }).click();
	await expect.poll(() => page.getByText('Анна', { exact: true }).query()).toBeNull();
	await expect.element(page.getByText('Борис', { exact: true })).toBeVisible();
	await page.getByRole('option', { name: 'Все' }).click();
	await expect.element(page.getByText('Анна', { exact: true })).toBeVisible();
	await page.getByRole('combobox', { name: 'Менеджер' }).fill('дарья жукова');
	await userEvent.tab();
	await expect.poll(() => page.getByText('Анна', { exact: true }).query()).toBeNull();
});

test('подсказку видно и при переходе клавишей Tab', async () => {
	const stops = [
		page.getByRole('menuitem', { name: 'Главная' }),
		buttonOf('Поиск'),
		page.getByRole('tab', { name: 'Заявки' }),
		buttonOf('Действия').first()
	];

	for (const stop of stops) {
		await userEvent.tab();
		await expect.element(stop).toHaveFocus();
	}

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

test('главное меню создаёт заявку, удалённая переезжает на другую вкладку, поиск переживает сворачивание', async () => {
	await page.getByRole('menuitem', { name: 'Новая заявка' }).click();
	await expect.element(windowOf('Заявка 3')).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(page.getByText('Новый клиент', { exact: true })).toBeVisible();

	await buttonOf('Поиск').click();
	await page.getByRole('textbox', { name: 'Клиент' }).fill('анна');
	await expect.poll(() => page.getByText('Борис', { exact: true }).query()).toBeNull();
	await buttonOf('Поиск').click();
	await buttonOf('Поиск').click();
	await expect.element(page.getByRole('textbox', { name: 'Клиент' })).toHaveValue('анна');

	await page.getByText('Анна', { exact: true }).click({ button: 'right' });
	await page.getByRole('menuitem', { name: 'Удалить' }).click();
	await confirm.getByRole('button', { name: 'Удалить' }).click();
	await page.getByRole('tab', { name: 'Удалённые' }).click();
	await expect.element(page.getByRole('tabpanel')).toHaveTextContent('Анна');
});

test('окно поверх страницы закрывает главное меню', async () => {
	await page.getByRole('menuitem', { name: 'CRM' }).click();
	await expect.element(page.getByRole('menuitem', { name: 'Клиенты' })).toBeVisible();
	await page.getByRole('menuitem', { name: 'Новая заявка' }).click();

	await expect.element(windowOf('Заявка 3')).toBeVisible();
	expect(page.getByRole('menu').query()).toBeNull();
});
