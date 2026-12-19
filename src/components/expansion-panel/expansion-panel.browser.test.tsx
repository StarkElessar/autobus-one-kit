import '#styles/tokens.css';

import { useEffect, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Input } from '#components/input';
import { applyTheme } from '#storybook/themes';

import { ExpansionPanel } from './index';

const header = (name = 'Персональные данные') => page.getByRole('button', { name, exact: true });

beforeEach(async () => {
	applyTheme('classic');
	// курсор остаётся там, где его бросил прошлый тест
	await userEvent.unhover(document.body);
});

test('EP-1: клик, Enter и пробел разворачивают и сворачивают', async () => {
	const onOpenChange = vi.fn();

	await render(<ExpansionPanel title='Персональные данные' onOpenChange={onOpenChange}>Текст</ExpansionPanel>);
	await header().click();
	await expect.element(page.getByText('Текст')).toBeVisible();
	expect(header().element().getAttribute('aria-controls')).toBe(page.getByText('Текст').element().id);

	await userEvent.keyboard('{Enter}');
	expect(page.getByText('Текст').elements()).toEqual([]);
	await userEvent.keyboard(' ');
	await expect.element(page.getByText('Текст')).toBeVisible();
	expect(onOpenChange.mock.calls).toEqual([[true], [false], [true]]);
});

test('EP-1: Tab останавливается на каждой шапке', async () => {
	await render(
		<>
			<ExpansionPanel title='Первый'>Текст</ExpansionPanel>
			<ExpansionPanel title='Второй'>Текст</ExpansionPanel>
		</>
	);
	await userEvent.tab();
	await expect.element(header('Первый')).toHaveFocus();
	await userEvent.tab();
	await expect.element(header('Второй')).toHaveFocus();
});

test('EP-2: изначально свёрнут, с defaultOpen развёрнут', async () => {
	await render(
		<>
			<ExpansionPanel title='Первый'>Один</ExpansionPanel>
			<ExpansionPanel title='Второй' defaultOpen>Два</ExpansionPanel>
		</>
	);

	await expect.element(header('Первый')).toHaveAttribute('aria-expanded', 'false');
	expect(page.getByText('Один').elements()).toEqual([]);
	await expect.element(header('Второй')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(page.getByText('Два')).toBeVisible();
});

test('EP-2: страница может не согласиться', async () => {
	const onOpenChange = vi.fn();

	await render(<ExpansionPanel title='Персональные данные' open onOpenChange={onOpenChange}>Текст</ExpansionPanel>);
	await header().click();

	expect(onOpenChange.mock.calls).toEqual([[false]]);
	await expect.element(page.getByText('Текст')).toBeVisible();
});

test('EP-3: недоступный не сворачивается', async () => {
	await render(<ExpansionPanel title='Персональные данные' defaultOpen disabled>Текст</ExpansionPanel>);
	await header().click({ force: true });

	await expect.element(page.getByText('Текст')).toBeVisible();
	expect(getComputedStyle(header().element()).opacity).toBe('0.65');
});

test.each([[false, ''], [true, 'Иван']])('EP-4: keepMounted %s, после сворачивания в поле «%s»', async (keepMounted, text) => {
	await render(
		<ExpansionPanel title='Персональные данные' keepMounted={keepMounted}><Input aria-label='Имя'/></ExpansionPanel>
	);
	expect(document.querySelector('input')).toBeNull();

	await header().click();
	await page.getByRole('textbox').fill('Иван');
	await header().click();
	expect(page.getByRole('textbox').elements()).toEqual([]);

	await header().click();
	await expect.element(page.getByRole('textbox')).toHaveValue(text);
});

/** Блок сворачивает страница. */
function Form() {
	const [isOpen, setIsOpen] = useState(true);

	useEffect(() => {
		const handleSave = () => {
			setIsOpen(false);
		};

		document.addEventListener('save-form', handleSave);

		return () => {
			document.removeEventListener('save-form', handleSave);
		};
	}, []);

	return (
		<ExpansionPanel title='Персональные данные' open={isOpen} onOpenChange={setIsOpen}>
			<Input aria-label='Имя'/>
		</ExpansionPanel>
	);
}

test('EP-5: страница свернула блок, фокус из него уходит на шапку', async () => {
	await render(<Form/>);
	await userEvent.click(page.getByRole('textbox'));
	document.dispatchEvent(new Event('save-form'));

	await expect.element(header()).toHaveFocus();
	await expect.element(header()).toHaveAttribute('aria-expanded', 'false');
});
