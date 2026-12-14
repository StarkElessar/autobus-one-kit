import '#styles/tokens.css';

import type { SubmitEvent } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { PasswordInput } from './index';

const input = () => page.getByTestId('input').element() as HTMLInputElement;
const eye = () => page.getByRole('button');

beforeEach(async () => {
	applyTheme('classic');
	// курсор остаётся там, где его бросил прошлый тест
	await userEvent.unhover(document.body);
});

test('PW-1: кнопка показывает символы, повторное нажатие скрывает', async () => {
	await render(<PasswordInput data-testid='input' defaultValue='тайна'/>);
	expect(input().type).toBe('password');

	await page.getByRole('button', { name: 'Показать пароль' }).click();
	expect(input().type).toBe('text');

	await page.getByRole('button', { name: 'Скрыть пароль' }).click();
	expect(input().type).toBe('password');
});

test('PW-2: переключение не трогает значение, фокус и курсор', async () => {
	const onValueChange = vi.fn();

	await render(<PasswordInput data-testid='input' defaultValue='тайна' onValueChange={onValueChange}/>);
	input().focus();

	for (const caret of [2, 4]) {
		input().setSelectionRange(caret, caret);
		await eye().click();

		expect(document.activeElement).toBe(input());
		expect([input().value, input().selectionStart, input().selectionEnd]).toEqual(['тайна', caret, caret]);
	}

	expect(onValueChange).not.toHaveBeenCalled();
});

test('PW-3: до кнопки можно дойти по Tab, форму она не отправляет', async () => {
	const onSubmit = vi.fn((event: SubmitEvent) => {
		event.preventDefault();
	});

	await render(<form onSubmit={onSubmit}><PasswordInput data-testid='input' defaultValue='тайна'/></form>);
	await userEvent.keyboard('{Tab}{Tab}');
	expect(document.activeElement).toBe(eye().element());

	await userEvent.keyboard('{Enter}');
	expect(input().type).toBe('text');
	expect(onSubmit).not.toHaveBeenCalled();
});

test('PW-4: у недоступного поля кнопка недоступна, у поля только для чтения работает', async () => {
	const screen = await render(<PasswordInput data-testid='input' defaultValue='тайна' disabled/>);

	expect((eye().element() as HTMLButtonElement).disabled).toBe(true);

	await screen.rerender(<PasswordInput data-testid='input' defaultValue='тайна' readOnly/>);
	await eye().click();
	expect(input().type).toBe('text');
});

test('правила значения те же, что у Input', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<PasswordInput data-testid='input' value={null} onValueChange={onValueChange}/>);

	expect(input().value).toBe('');

	await screen.rerender(<PasswordInput data-testid='input' value='а' onValueChange={onValueChange}/>);
	expect(onValueChange).not.toHaveBeenCalled();

	input().focus();
	await userEvent.keyboard('{End}{Backspace}');
	expect(onValueChange.mock.calls).toEqual([['']]);
});

test('кнопка внутри рамки, тема меняет её вместе с полем', async () => {
	await render(<div style={{ width: 200 }}><PasswordInput data-testid='input' style={{ transition: 'none' }}/></div>);

	const frame = input().parentElement as HTMLElement;
	const size = () => [frame, eye().element()].map((element) => {
		const { width, height } = element.getBoundingClientRect();

		return [width, height];
	});

	frame.style.transition = 'none';
	expect(size()).toEqual([[200, 30], [28, 28]]);

	applyTheme('probe');
	await expect.poll(size).toEqual([[200, 48], [46, 46]]);
});
