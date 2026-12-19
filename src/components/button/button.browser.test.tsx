import '#styles/tokens.css';

import type { ComponentProps, SubmitEvent } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { saveIcon } from '#icons';
import { applyTheme } from '#storybook/themes';

import { Button, ButtonVariant } from './index';

const button = () => page.getByRole('button').element();
const style = () => getComputedStyle(button());
const height = () => button().getBoundingClientRect().height;

beforeEach(async () => {
	applyTheme('classic');
	document.documentElement.style.fontSize = '16px';
	// курсор остаётся там, где его бросил прошлый тест, и кнопка оказалась бы в наведении
	await userEvent.unhover(document.body);
});

test('BT-1: без type="submit" кнопка не отправляет форму', async () => {
	const onSubmit = vi.fn((event: SubmitEvent) => {
		event.preventDefault();
	});

	await render(
		<form onSubmit={onSubmit}>
			<Button>Обычная</Button>
			<Button type='submit'>Отправить</Button>
		</form>
	);

	await page.getByRole('button', { name: 'Обычная' }).click();
	expect(onSubmit).not.toHaveBeenCalled();

	await page.getByRole('button', { name: 'Отправить' }).click();
	expect(onSubmit).toHaveBeenCalledOnce();
});

test('BT-2: недоступная кнопка не вызывает onClick и полупрозрачна', async () => {
	const onClick = vi.fn();

	await render(<Button disabled onClick={onClick}>Ок</Button>);
	await page.getByRole('button').click({ force: true });

	expect(onClick).not.toHaveBeenCalled();
	expect(style().opacity).toBe('0.65');
});

test('BT-3: Enter и пробел срабатывают как клик', async () => {
	const onClick = vi.fn();

	await render(<Button onClick={onClick}>Ок</Button>);
	await userEvent.keyboard('{Tab}{Enter}');
	expect(onClick).toHaveBeenCalledTimes(1);

	await userEvent.keyboard(' ');
	expect(onClick).toHaveBeenCalledTimes(2);
});

test('BT-4: длинный текст остаётся в одну строку', async () => {
	await render(<div style={{ width: 60 }}><Button>Очень длинная подпись кнопки</Button></div>);

	const range = document.createRange();

	range.selectNodeContents(button());

	const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));

	expect(lines.size).toBe(1);
});

test.each(['12px', '16px'])('BT-5: корневой шрифт %s не меняет размер', async (rootFontSize) => {
	document.documentElement.style.fontSize = rootFontSize;
	await render(<Button>Ок</Button>);

	expect([height(), style().fontSize]).toEqual([30, '12px']);
});

test('тема меняет кнопку целиком', async () => {
	await render(<Button>Ок</Button>);

	const look = () => [style().backgroundColor, height(), style().borderRadius, style().fontSize, style().fontFamily];

	expect(look()).toEqual(['rgb(217, 236, 245)', 30, '4px', '12px', '"MS Sans Serif", arial, serif']);

	applyTheme('probe');
	await expect.poll(look).toEqual(['rgb(243, 232, 255)', 48, '22px', '18px', 'georgia, serif']);
});

test('у обычной кнопки своя рамка, у основной рамка цвета фона', async () => {
	const screen = await render(<Button>Ок</Button>);

	expect(style().borderColor).toBe('rgb(163, 208, 228)');

	await screen.rerender(<Button variant={ButtonVariant.Primary}>Ок</Button>);
	await expect.poll(() => [style().backgroundColor, style().borderColor, style().color])
		.toEqual(['rgb(63, 126, 163)', 'rgb(63, 126, 163)', 'rgb(255, 255, 255)']);
});

test('кольцо фокуса видно только у основной кнопки', async () => {
	const screen = await render(<Button>Ок</Button>);

	await userEvent.keyboard('{Tab}');
	await expect.poll(() => style().boxShadow).toBe('rgba(0, 0, 0, 0) 0px 0px 0px 3px');

	await screen.rerender(<Button variant={ButtonVariant.Primary}>Ок</Button>);
	await expect.poll(() => style().boxShadow).toBe('color(srgb 0.247059 0.494118 0.639216 / 0.5) 0px 0px 0px 3px');
});

test('BT-6: кнопка, ставшая недоступной под курсором, теряет наведение', async () => {
	await render(<Button style={{ transition: 'none' }}>Ок</Button>);

	const colors = () => [style().backgroundColor, style().borderColor];

	await page.getByRole('button').hover();
	expect(colors()).toEqual(['rgb(85, 197, 243)', 'rgb(85, 197, 243)']);

	// Браузер снимает :hover не сразу. Меняем атрибут сами, чтобы успеть проверить вид до этого
	button().toggleAttribute('disabled', true);
	expect(button().matches(':hover')).toBe(true);
	expect(colors()).toEqual(['rgb(217, 236, 245)', 'rgb(163, 208, 228)']);
});

test('BT-7: кнопка только с иконкой квадратная, даже в тесной строке', async () => {
	await render(
		<div style={{ display: 'flex', width: 10 }}>
			<Button icon={saveIcon} aria-label='Сохранить'/>
		</div>
	);

	const box = button().getBoundingClientRect();

	expect([box.width, box.height]).toEqual([30, 30]);
});

test.each([
	['false', false],
	['пустая строка', ''],
	['набор пустых значений', [null, '', false]]
])('подпись «%s» не считается текстом', async (_, children) => {
	await render(<Button icon={saveIcon} aria-label='Сохранить'>{children}</Button>);

	expect(button().getBoundingClientRect().width).toBe(30);
});

test('подпись 0 считается текстом', async () => {
	await render(<Button icon={saveIcon}>{0}</Button>);

	expect(button().getBoundingClientRect().width).toBeGreaterThan(30);
});

test('иконка стоит перед текстом', async () => {
	await render(<Button icon={saveIcon}>Сохранить</Button>);

	expect([button().firstElementChild?.tagName, button().lastChild?.textContent]).toEqual(['svg', 'Сохранить']);
});

test('BT-8: as="a" даёт настоящую ссылку с видом кнопки', async () => {
	// такие правила для ссылок есть почти на любой странице, кнопку они менять не должны
	await render(
		<>
			<style>{'a:link, a:hover { color: red; text-decoration: underline; }'}</style>
			<Button as='a' href='#order' target='_blank' style={{ transition: 'none' }}>Открыть</Button>
		</>
	);

	const link = page.getByRole('link').element();
	const look = () => {
		const { backgroundColor, color, textDecorationLine } = getComputedStyle(link);

		return [backgroundColor, color, textDecorationLine];
	};

	expect([link.tagName, link.getAttribute('href'), link.getAttribute('target'), link.hasAttribute('type')])
		.toEqual(['A', '#order', '_blank', false]);
	expect(link.getBoundingClientRect().height).toBe(30);
	expect(look()).toEqual(['rgb(217, 236, 245)', 'rgb(0, 63, 89)', 'none']);

	await page.getByRole('link').hover();
	expect(look()).toEqual(['rgb(85, 197, 243)', 'rgb(0, 63, 89)', 'none']);
});

test('BT-8: as принимает компонент, его пропсы доходят до него', async () => {
	const Link = ({ to, ...rest }: ComponentProps<'a'> & { to: string }) => <a {...rest} href={`#${to}`}/>;

	await render(<Button as={Link} to='orders' icon={saveIcon} aria-label='Заказы' className='mine'/>);

	const link = page.getByRole('link', { name: 'Заказы' }).element();
	const { width, height } = link.getBoundingClientRect();

	expect([link.getAttribute('href'), link.classList.contains('mine'), width, height]).toEqual(['#orders', true, 30, 30]);
});

test('className и style потребителя добавляются к своим', async () => {
	await render(<Button className='mine' style={{ marginTop: 7 }}>Ок</Button>);

	expect(button().classList.length).toBeGreaterThan(1);
	expect([button().classList.contains('mine'), style().marginTop]).toEqual([true, '7px']);
});

test.each(Object.values(ButtonVariant))('у нажатой кнопки %s кольцо фокуса то же, что у обычной', async (variant) => {
	applyTheme('classic');

	const ring = async (pressed: boolean) => {
		const { unmount } = await render(<Button variant={variant} aria-pressed={pressed} style={{ transition: 'none' }}>Вид</Button>);
		const element = page.getByRole('button').element() as HTMLButtonElement;

		element.focus();

		const { boxShadow } = getComputedStyle(element);

		await unmount();

		return boxShadow;
	};

	expect(await ring(true)).toBe(await ring(false));
});
