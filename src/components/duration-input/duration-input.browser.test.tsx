import '#styles/tokens.css';

import type { ComponentProps } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { DurationInput } from './index';

const onValueChange = vi.fn();

const field = () => page.getByRole('combobox');
const input = () => field().element() as HTMLInputElement;
const option = (name: string) => page.getByRole('option', { name, exact: true });
const last = () => onValueChange.mock.lastCall?.[0] as number | null | undefined;

const example = (props: ComponentProps<typeof DurationInput> = {}) => (
	<DurationInput aria-label='В пути' onValueChange={onValueChange} {...props}/>
);

const enter = async (text: string) => {
	await field().fill(text);
	await userEvent.tab();
};

beforeEach(() => {
	applyTheme('classic');
	onValueChange.mockClear();
});

test('DU-1: записи длительности', async () => {
	await render(example());

	for (const [text, minutes, shown] of [
		['25:30', 1530, '25:30'],
		['130', 90, '01:30'],
		['2530', 1530, '25:30'],
		['5', 300, '05:00'],
		['0', 0, '00:00']
	] as const) {
		await enter(text);
		expect(last()).toBe(minutes);
		await expect.element(field()).toHaveValue(shown);
	}

	await enter('1:75');
	expect(last()).toBeNull();
	expect(input().validationMessage).toBe('Неверное время');
	await enter('');
	expect(input().checkValidity()).toBe(true);
});

test('DU-2: без границ от 0 до 100 часов', async () => {
	await render(example());

	await enter('-1:30');
	expect(input().checkValidity()).toBe(false);
	await enter('100:01');
	expect(input().checkValidity()).toBe(false);
	await enter('100:00');
	expect(last()).toBe(6000);
});

test('DU-2: отрицательная граница', async () => {
	await render(example({ min: -720, max: 720, defaultValue: -90 }));

	await expect.element(field()).toHaveValue('-01:30');
	await userEvent.click(field());
	await expect.element(option('-01:30')).toHaveAttribute('aria-selected', 'true');
	await enter('-2');
	expect(last()).toBe(-120);
	await enter('-13:00');
	expect(input().checkValidity()).toBe(false);
});

test('DU-3: шаг растёт, step делает его одинаковым', async () => {
	const screen = await render(example({ defaultValue: 60 }));

	await userEvent.click(field());
	await userEvent.keyboard('{ArrowUp}{Enter}');
	expect(last()).toBe(55);
	await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
	expect(last()).toBe(70);

	await screen.rerender(example({ step: 15 }));
	await userEvent.click(field());
	await userEvent.click(option('01:30'));
	expect(last()).toBe(90);
});
