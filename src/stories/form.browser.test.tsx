import '#styles/tokens.css';

import { composeStories } from '@storybook/react-vite';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import * as stories from './form.stories';

const { Empty, ViewMode } = composeStories(stories);

const errorColor = 'rgb(220, 53, 69)';
const messages = [
	'Введите название',
	'Введите пароль',
	'Введите цену',
	'Введите договор',
	'Введите телефон',
	'Введите комментарий',
	'Выберите вид',
	'Выберите дни',
	'Нужно согласие'
];

const shownMessages = () => messages.filter((message) => page.getByText(message).query());
const save = () => page.getByRole('button', { name: 'Сохранить' }).click();
const field = (name: RegExp) => page.getByRole('textbox', { name });

/** Сколько контролов красные: у кнопок рамку ошибки рисует `::after` группы. */
const countInvalid = () => [...document.querySelectorAll('form *')].filter((element) =>
	[getComputedStyle(element), getComputedStyle(element, '::after')].some(({ borderTopColor, borderTopWidth, borderTopStyle }) =>
		borderTopColor === errorColor && borderTopWidth !== '0px' && borderTopStyle !== 'none')).length;

beforeEach(() => {
	applyTheme('classic');
	// цвет рамки меняется плавно
	document.documentElement.style.setProperty('--autobus-transition-duration', '0s');
});

test('ошибки сервера: подсветились все, исправленная погасла, повторная подсветилась снова', async () => {
	const onSave = vi.fn();

	await render(<Empty onSave={onSave}/>);
	expect(countInvalid()).toBe(0);

	await save();
	await expect.poll(shownMessages).toEqual(messages);
	// у радио две отметки, у остальных по одной рамке
	expect(countInvalid()).toBe(messages.length + 1);

	await field(/Название/).fill('Вечерний город');
	expect(shownMessages()).toEqual(messages.slice(1));
	expect(countInvalid()).toBe(messages.length);

	await field(/Название/).clear();
	expect(shownMessages()).toEqual(messages.slice(1));

	await save();
	await expect.poll(shownMessages).toEqual(messages);
	expect(onSave).toHaveBeenCalledTimes(2);
});

test('каждый контрол снимает свою ошибку, и форма сохраняется', async () => {
	const onSave = vi.fn();

	await render(<Empty onSave={onSave}/>);
	await save();
	await expect.poll(shownMessages).toEqual(messages);

	const fill = async (name: RegExp, text: string) => {
		await field(name).click();
		await userEvent.keyboard(text);
		// число и телефон окончательны после ухода
		await userEvent.tab();
	};

	const steps = [
		() => fill(/Название/, 'Вечерний город'),
		() => page.getByLabelText(/Пароль группы/).fill('secret'),
		() => fill(/Цена/, '1500,5'),
		() => fill(/Договор/, '12345A'),
		() => fill(/Телефон/, '89123456789'),
		() => fill(/Комментарий/, 'У фонтана'),
		() => page.getByText('Личная').click(),
		() => page.getByRole('button', { name: 'Ср' }).click(),
		() => page.getByText('Показывать на сайте').click()
	];

	for (const [index, step] of steps.entries()) {
		await step();
		expect(shownMessages()).toEqual(messages.slice(index + 1));
	}

	await save();
	await expect.poll(() => onSave.mock.lastCall).toEqual([{
		name: 'Вечерний город',
		password: 'secret',
		price: 1500.5,
		account: '12-345/A',
		phone: '+79123456789',
		comment: 'У фонтана',
		kind: 'personal',
		days: [3],
		isPublic: true
	}]);

	// форма закрылась для правки
	await expect.element(page.getByText('1 500,50 ₽', { exact: true })).toBeVisible();
	await expect.element(page.getByText('+7 912 345-67-89')).toBeVisible();
	expect(page.getByRole('textbox').elements()).toHaveLength(0);
});

test('число и телефон, которые набрали и сразу сохранили по Enter, доходят целиком', async () => {
	const onSave = vi.fn();

	await render(<ViewMode onSave={onSave} initialEditing/>);
	await field(/Телефон/).click();
	input(/Телефон/).select();
	await userEvent.keyboard('89031234567{Enter}');
	await expect.poll(() => onSave.mock.lastCall).toMatchObject([{ phone: '+79031234567' }]);

	await page.getByRole('button', { name: 'Править' }).click();
	await field(/Цена/).click();
	input(/Цена/).select();
	await userEvent.keyboard('2500{Enter}');
	await expect.poll(() => onSave.mock.lastCall).toMatchObject([{ phone: '+79031234567', price: 2500 }]);
});

test('ошибка телефона не стирает остальные', async () => {
	await render(<Empty/>);
	await save();
	await expect.poll(shownMessages).toEqual(messages);

	await field(/Телефон/).click();
	await userEvent.keyboard('912');
	await save();

	await expect.element(page.getByText('Некорректно введён номер телефона')).toBeVisible();
	expect(shownMessages()).toEqual(messages.filter((message) => message !== 'Введите телефон'));
});

test('недописанный телефон страница не отправляет', async () => {
	const onSave = vi.fn();

	await render(<ViewMode onSave={onSave} initialEditing/>);
	await field(/Телефон/).click();
	await userEvent.keyboard('{End}{Backspace}{Enter}');

	await expect.element(page.getByText('Некорректно введён номер телефона')).toBeVisible();
	expect(onSave).not.toHaveBeenCalled();
});

function input(name: RegExp) {
	return field(name).element() as HTMLInputElement;
}
