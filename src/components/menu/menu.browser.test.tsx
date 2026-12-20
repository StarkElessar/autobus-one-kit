import '#styles/tokens.css';

import { type ReactNode, StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { ContextMenu } from '#components/context-menu';
import { DropDownButton } from '#components/drop-down-button';
import { openLayer } from '#internal/layers';
import { applyTheme } from '#storybook/themes';

import { Menu } from './index';

const trigger = () => page.getByRole('button', { name: 'Действия' });
const menu = () => page.getByRole('menu');
const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
const focused = () => document.activeElement?.textContent;

const open = (items: ReactNode) => render(
	<div style={{ padding: 40 }}><DropDownButton items={items}>Действия</DropDownButton></div>
);

const items = (
	<>
		<Menu.Item>Править</Menu.Item>
		<Menu.Item disabled>Закрыть</Menu.Item>
		<Menu.Separator/>
		<Menu.Item>Удалить</Menu.Item>
	</>
);

beforeEach(async () => {
	applyTheme('classic');
	await userEvent.unhover(document.body);
});

test.each([
	['мышью', () => item('Править').click()],
	['Enter', () => userEvent.keyboard('{ArrowDown}{Enter}')],
	['пробелом', () => userEvent.keyboard('{ArrowDown} ')]
])('ME-1: выбор %s зовёт onSelect и закрывает меню', async (_, select) => {
	const onSelect = vi.fn();

	await open(<Menu.Item onSelect={onSelect}>Править</Menu.Item>);
	await trigger().click();
	await select();

	expect(onSelect).toHaveBeenCalledOnce();
	expect(menu().query()).toBeNull();
});

test('ME-1: Enter, который всё ещё держат после открытия, ничего не выбирает', async () => {
	const onSelect = vi.fn();

	await open(<Menu.Item onSelect={onSelect}>Править</Menu.Item>);
	(trigger().element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter>3}');
	expect(onSelect).not.toHaveBeenCalled();
	expect(menu().query()).not.toBeNull();

	await userEvent.keyboard('{/Enter}{Enter}');
	expect(onSelect).toHaveBeenCalledOnce();
});

test('ME-2: стрелки ходят по кругу, Home и End ведут на край', async () => {
	await open(items);
	await trigger().click();

	const seen: unknown[] = [];

	for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
		await userEvent.keyboard(`{${key}}`);
		seen.push(focused());
	}

	expect(seen).toEqual(['Править', 'Закрыть', 'Удалить', 'Править', 'Удалить', 'Править', 'Удалить']);
});

test('ME-2: в только что открытом мышью меню ничего не выделено, стрелка вверх ведёт на последний пункт', async () => {
	await open(items);
	await trigger().click();
	expect(document.activeElement).toBe(menu().element());

	await userEvent.keyboard('{ArrowUp}');
	expect(focused()).toBe('Удалить');
});

test('ME-2: подсветка одна для мыши и стрелок, уходит вместе с мышью', async () => {
	await open(items);
	await trigger().click();
	await item('Править').hover();
	expect(focused()).toBe('Править');
	expect(getComputedStyle(item('Править').element()).backgroundColor).toBe('rgb(85, 197, 243)');

	await userEvent.keyboard('{End}');
	expect(getComputedStyle(item('Править').element()).backgroundColor).toBe('rgba(0, 0, 0, 0)');

	await item('Править').hover({ position: { x: 5, y: 5 } });
	await userEvent.unhover(item('Править'));
	expect(document.activeElement).toBe(menu().element());
});

test('ME-3: недоступный пункт бледный, выбор на нём ничего не делает', async () => {
	const onSelect = vi.fn();

	await open(<Menu.Item disabled onSelect={onSelect}>Закрыть</Menu.Item>);
	await trigger().click();
	await item('Закрыть').hover({ force: true });
	expect(document.activeElement).toBe(menu().element());
	expect(getComputedStyle(item('Закрыть').element()).opacity).toBe('0.65');

	await item('Закрыть').click({ force: true });
	await userEvent.keyboard('{Home}{Enter} ');
	expect(focused()).toBe('Закрыть');
	expect(onSelect).not.toHaveBeenCalled();
	expect(menu().query()).not.toBeNull();
	await expect.element(item('Закрыть')).toBeDisabled();
});

test('ME-3: недоступная ссылка никуда не ведёт', async () => {
	await open(<Menu.Item disabled href='#away'>Заказ</Menu.Item>);
	await trigger().click();

	expect(item('Заказ').element().hasAttribute('href')).toBe(false);
});

test('ME-5: Esc закрывает меню', async () => {
	await open(items);
	await trigger().click();
	await userEvent.keyboard('{Escape}');

	expect(menu().query()).toBeNull();
});

test('ME-5: прокрутка того, в чём стоит меню, закрывает его, чужая и своя нет', async () => {
	await render(
		<>
			<div data-testid='other' style={{ height: 50, overflow: 'auto' }}><div style={{ height: 500 }}/></div>
			<div data-testid='around' style={{ height: 100, overflow: 'auto' }}>
				<div style={{ height: 500 }}>
					<DropDownButton items={Array.from({ length: 100 }, (_, index) => <Menu.Item key={index}>{index}</Menu.Item>)}>
						Действия
					</DropDownButton>
				</div>
			</div>
		</>
	);
	await trigger().click();

	const scroll = async (element: Element | null) => {
		element?.scrollTo(0, 30);
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
	};

	await scroll(page.getByTestId('other').element());
	await scroll(menu().element().parentElement);
	expect(menu().element().parentElement?.scrollTop).toBe(30);

	await scroll(page.getByTestId('around').element());
	await expect.poll(() => menu().query()).toBeNull();
});

test('ME-6: длинное меню не выше экрана и прокручивается', async () => {
	await open(Array.from({ length: 100 }, (_, index) => <Menu.Item key={index}>{index}</Menu.Item>));
	await trigger().click();
	await userEvent.keyboard('{End}');

	const last = item('99').element().getBoundingClientRect();

	expect(last.bottom).toBeLessThanOrEqual(window.innerHeight);
	expect(last.top).toBeGreaterThan(0);
});

test('ME-6: длинный пункт переносится и не выходит за экран', async () => {
	await open(<Menu.Item>{'Договор на перевозку пассажиров '.repeat(20)}{'ы'.repeat(500)}</Menu.Item>);
	await trigger().click();

	const popup = () => menu().element().parentElement?.getBoundingClientRect();

	await expect.poll(() => popup()?.right).toBeLessThanOrEqual(window.innerWidth);
	expect(popup()?.left).toBeGreaterThanOrEqual(0);
	expect(menu().element().scrollWidth).toBeLessThanOrEqual(window.innerWidth);
});

test('ME-7: средняя кнопка тоже выбирает, но только ссылку', async () => {
	const onSelect = vi.fn();

	// без этого тест открыл бы новую вкладку
	document.addEventListener('auxclick', (event) => {
		event.preventDefault();
	}, { once: true, capture: true });
	await open(
		<>
			<Menu.Item onSelect={onSelect}>Править</Menu.Item>
			<Menu.Item href='#order' onSelect={onSelect}>Заказ</Menu.Item>
		</>
	);
	await trigger().click();
	await item('Править').click({ button: 'middle' });
	expect(onSelect).not.toHaveBeenCalled();

	document.addEventListener('auxclick', (event) => {
		event.preventDefault();
	}, { once: true, capture: true });
	await item('Заказ').click({ button: 'middle' });
	expect(onSelect).toHaveBeenCalledOnce();
	expect(menu().query()).toBeNull();
});

test('ME-7: пункт с href это ссылка, onSelect тоже срабатывает', async () => {
	const onSelect = vi.fn();

	await open(<Menu.Item href='#order' target='_self' onSelect={onSelect}>Заказ</Menu.Item>);
	await trigger().click();
	expect(item('Заказ').element().tagName).toBe('A');

	await userEvent.keyboard('{ArrowDown} ');
	expect(window.location.hash).toBe('#order');
	expect(onSelect).toHaveBeenCalledOnce();
	expect(menu().query()).toBeNull();
	window.history.replaceState(null, '', window.location.pathname + window.location.search);
});

test('ME-7: ссылка в новую вкладку не отдаёт ей эту страницу', async () => {
	await open(<Menu.Item href='/orders/7' target='_blank'>Заказ</Menu.Item>);
	await trigger().click();

	await expect.element(item('Заказ')).toHaveAttribute('rel', 'noopener');
});

test.each([
	['Esc', () => userEvent.keyboard('{Escape}')],
	['выбора', () => item('Править').click()]
])('ME-8: после %s фокус возвращается', async (_, close) => {
	await open(items);
	await trigger().click();
	await close();

	expect(document.activeElement).toBe(trigger().element());
});

test('ME-8: onSelect может увести фокус', async () => {
	await render(
		<>
			<input/>
			<DropDownButton
				items={(
					<Menu.Item
						onSelect={() => {
							(page.getByRole('textbox').element() as HTMLElement).focus();
						}}
					>
						Искать
					</Menu.Item>
				)}
			>
				Действия
			</DropDownButton>
		</>
	);
	await trigger().click();
	await item('Искать').click();

	expect(document.activeElement).toBe(page.getByRole('textbox').element());
});

test('ME-8: клик мимо оставляет фокус там, куда кликнули, Tab ведёт дальше', async () => {
	await render(
		<>
			<input style={{ position: 'fixed', bottom: 0 }}/>
			<DropDownButton items={items}>Действия</DropDownButton>
			<button type='button' style={{ marginLeft: 200 }}>Дальше</button>
		</>
	);
	await trigger().click();
	await page.getByRole('textbox').click();
	expect(menu().query()).toBeNull();
	expect(document.activeElement).toBe(page.getByRole('textbox').element());

	await trigger().click();
	await userEvent.tab();
	expect(menu().query()).toBeNull();
	expect(focused()).toBe('Дальше');
});

test('выделенный пункт исчез: стрелки работают дальше', async () => {
	const screen = await render(<DropDownButton items={items}>Действия</DropDownButton>);

	await trigger().click();
	await userEvent.keyboard('{ArrowDown}');
	await screen.rerender(<DropDownButton items={<Menu.Item key='new'>Новый</Menu.Item>}>Действия</DropDownButton>);
	await expect.poll(() => document.activeElement).toBe(menu().element());

	await userEvent.keyboard('{ArrowDown}');
	expect(focused()).toBe('Новый');
});

test('меню у кнопки в <label>: клик по разделителю его не закрывает', async () => {
	await render(<label>Счёт <DropDownButton items={items}>Действия</DropDownButton></label>);
	await page.getByRole('button').click();
	await page.getByRole('separator').click();

	expect(menu().query()).not.toBeNull();
});

test('пункт вне меню сообщает об ошибке', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);

	await expect(render(<Menu.Item>Править</Menu.Item>)).rejects.toThrow('Menu.Item работает только внутри меню');
});

test('в StrictMode получает фокус и возвращает его', async () => {
	await render(<StrictMode><DropDownButton items={items}>Действия</DropDownButton></StrictMode>);
	await trigger().click();
	expect(document.activeElement).toBe(menu().element());

	await userEvent.keyboard('{Escape}');
	expect(document.activeElement).toBe(trigger().element());
});

const nested = (onSelect?: () => void) => (
	<>
		<Menu.Item>Править</Menu.Item>
		<Menu.Sub label='Создать'>
			<Menu.Item onSelect={onSelect}>Акт</Menu.Item>
			<Menu.Item disabled>Счёт</Menu.Item>
			<Menu.Sub label='Ещё'><Menu.Item>Договор</Menu.Item></Menu.Sub>
		</Menu.Sub>
		<Menu.Sub label='Отправить'><Menu.Item>Почтой</Menu.Item></Menu.Sub>
		<Menu.Item>Удалить</Menu.Item>
	</>
);

const hover = (name: string) => item(name).hover();
const pause = (delay: number) => new Promise((resolve) => setTimeout(resolve, delay));

const openSub = async (onSelect?: () => void) => {
	await open(nested(onSelect));
	await trigger().click();
	await item('Создать').click();
	await expect.element(item('Акт')).toBeVisible();
};

test('ME-4: наведение открывает вложенное меню справа и не уводит в него фокус', async () => {
	await open(nested());
	await trigger().click();
	await expect.element(item('Создать')).toHaveAttribute('aria-expanded', 'false');
	await hover('Создать');
	await expect.element(item('Акт')).toBeVisible();
	await expect.element(item('Создать')).toHaveAttribute('aria-expanded', 'true');
	await expect.element(page.getByRole('menu', { name: 'Создать' })).toBeVisible();
	expect(focused()).toBe('Создать');

	const { right, top } = item('Создать').element().getBoundingClientRect();

	await expect.poll(() => item('Акт').element().getBoundingClientRect().left).toBe(right + 1);
	expect(item('Акт').element().getBoundingClientRect().top).toBe(top + 1);
});

test('ME-4: у правого края вложенное меню открывается слева', async () => {
	await render(
		<div style={{ position: 'absolute', right: 0 }}><DropDownButton items={nested()}>Действия</DropDownButton></div>
	);
	await trigger().click();
	await item('Создать').click();

	await expect.poll(() => item('Акт').element().getBoundingClientRect().right)
		.toBeLessThanOrEqual(item('Создать').element().getBoundingClientRect().left);
});

test.each(['{Enter}', ' ', '{ArrowRight}'])('ME-4: «%s» открывает и ставит на первый пункт, стрелка влево возвращает', async (key) => {
	await open(nested());
	await trigger().click();
	await userEvent.keyboard('{ArrowDown}{ArrowDown}');
	await userEvent.keyboard(key);
	await expect.element(item('Акт')).toHaveFocus();
	expect(getComputedStyle(item('Создать').element()).backgroundColor).toBe('rgb(85, 197, 243)');

	await userEvent.keyboard('{ArrowLeft}');
	expect(item('Акт').query()).toBeNull();
	expect(focused()).toBe('Создать');
});

test('ME-4: стрелка вправо входит в меню, уже открытое мышью', async () => {
	await openSub();
	expect(focused()).toBe('Создать');
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Акт')).toHaveFocus();

	await hover('Создать');
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Акт')).toHaveFocus();
});

test('ME-4: повторный клик по пункту не закрывает его меню', async () => {
	await openSub();
	await item('Создать').click();

	expect(item('Акт').query()).not.toBeNull();
});

test('ME-4: по диагонали через соседний пункт меню не закрывается', async () => {
	await openSub();

	const act = item('Акт').element();

	await hover('Отправить');
	await pause(150);
	await hover('Счёт');
	await pause(400);

	// то же самое меню, а не открытое заново
	expect(item('Акт').element()).toBe(act);
	expect(item('Почтой').query()).toBeNull();
});

test('ME-4: мышь ушла на соседний пункт: меню закрылось или сменилось', async () => {
	await openSub();
	await hover('Отправить');
	await expect.element(item('Почтой')).toBeVisible();
	expect(item('Акт').query()).toBeNull();

	await hover('Удалить');
	await expect.poll(() => item('Почтой').query()).toBeNull();
	expect(focused()).toBe('Удалить');
});

test('ME-4: меню открывается, и пока мышь движется по пункту', async () => {
	await open(nested());
	await trigger().click();

	for (let x = 5, start = performance.now(); performance.now() - start < 300; x = x === 5 ? 15 : 5) {
		await item('Создать').hover({ position: { x, y: 10 } });
	}

	expect(item('Акт').query()).not.toBeNull();
});

test('ME-4: мышь быстро ушла из меню через пункт: ничего не открылось', async () => {
	await open(nested());
	await trigger().click();
	await hover('Создать');
	await userEvent.unhover(item('Создать'));
	await pause(200);

	expect(menu().elements()).toHaveLength(1);
});

test('ME-4: мышь ушла из меню совсем: открытое вложенное остаётся', async () => {
	await openSub();
	await userEvent.unhover(item('Создать'));
	await pause(400);

	expect(menu().elements()).toHaveLength(2);
});

test('ME-4: пункт стал недоступным и снова доступным: меню само не открылось', async () => {
	const withDisabled = (disabled: boolean) => (
		<DropDownButton items={<Menu.Sub label='Создать' disabled={disabled}><Menu.Item>Акт</Menu.Item></Menu.Sub>}>
			Действия
		</DropDownButton>
	);
	const screen = await render(withDisabled(false));

	await trigger().click();
	await item('Создать').click();
	await screen.rerender(withDisabled(true));
	await screen.rerender(withDisabled(false));

	expect(menu().elements()).toHaveLength(1);
});

test('ME-6: широкому вложенному меню нет места ни справа, ни слева: оно на экране целиком', async () => {
	await open(
		<Menu.Sub label='Создать'><Menu.Item>{'Договор на перевозку '.repeat(20)}</Menu.Item></Menu.Sub>
	);
	await trigger().click();
	await item('Создать').click();

	const getSides = () => {
		const { left, right } = menu().elements()[1]?.parentElement?.getBoundingClientRect() ?? new DOMRect();

		return left >= 0 && right <= window.innerWidth && right > left;
	};

	await expect.poll(getSides).toBe(true);
});

test('ME-4: мышь прошла мимо, не задержавшись: ничего не открылось', async () => {
	await open(nested());
	await trigger().click();
	await hover('Создать');
	await hover('Удалить');
	await pause(200);

	expect(menu().elements()).toHaveLength(1);
});

test('ME-4: стрелка на соседний пункт закрывает вложенное', async () => {
	await openSub();
	await userEvent.keyboard('{ArrowDown}');

	expect(item('Акт').query()).toBeNull();
	expect(focused()).toBe('Отправить');
});

test('ME-4: три уровня, мышь в третьем держит все', async () => {
	await openSub();
	await hover('Ещё');
	await expect.element(item('Договор')).toBeVisible();
	await hover('Договор');
	await pause(400);

	expect(menu().elements()).toHaveLength(3);
	expect(focused()).toBe('Договор');
});

test('ME-4: недоступный пункт не открывается', async () => {
	await open(<Menu.Sub label='Создать' disabled><Menu.Item>Акт</Menu.Item></Menu.Sub>);
	await trigger().click();
	await item('Создать').hover({ force: true });
	await item('Создать').click({ force: true });
	await userEvent.keyboard('{Home}{ArrowRight}{Enter}');
	await pause(200);

	expect(menu().elements()).toHaveLength(1);
});

test('ME-1: выбор во вложенном меню закрывает всё и возвращает фокус', async () => {
	const onSelect = vi.fn();

	await openSub(onSelect);
	await item('Акт').click();

	expect(onSelect).toHaveBeenCalledOnce();
	expect(menu().query()).toBeNull();
	expect(document.activeElement).toBe(trigger().element());
});

test('ME-2: стрелки ходят внутри своего меню', async () => {
	await openSub();
	await userEvent.keyboard('{ArrowRight}{ArrowUp}');
	expect(focused()).toBe('Ещё');

	await userEvent.keyboard('{ArrowDown}');
	expect(focused()).toBe('Акт');
});

test('ME-5: Esc закрывает вложенное, потом основное', async () => {
	await openSub();
	await userEvent.keyboard('{ArrowRight}{Escape}');
	expect(menu().elements()).toHaveLength(1);
	expect(focused()).toBe('Создать');

	await userEvent.keyboard('{Escape}');
	expect(menu().query()).toBeNull();
});

test.each([
	['клик мимо', () => userEvent.click(document.body, { position: { x: 400, y: 400 } })],
	['Tab', () => userEvent.tab()]
])('ME-5: %s закрывает все', async (_, close) => {
	await openSub();
	await userEvent.keyboard('{ArrowRight}');
	await close();

	expect(menu().query()).toBeNull();
});

test('ME-8: Tab из вложенного меню ведёт дальше от кнопки', async () => {
	await render(
		<>
			<DropDownButton items={nested()}>Действия</DropDownButton>
			<button type='button'>Дальше</button>
		</>
	);
	await trigger().click();
	await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}');
	await expect.element(item('Акт')).toHaveFocus();
	await userEvent.tab();

	expect(focused()).toBe('Дальше');
});

test('ME-8: сверху открылось окно: закрылось всё, фокус на кнопке', async () => {
	await openSub();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(item('Акт')).toHaveFocus();

	const closeLayer = openLayer({ takesEscape: () => false, onEscape: () => undefined });

	await expect.poll(() => menu().query()).toBeNull();
	expect(document.activeElement).toBe(trigger().element());
	closeLayer();
});

test('выделенный пункт исчез из вложенного меню: фокус остаётся в нём', async () => {
	const withItem = (child: ReactNode) => (
		<DropDownButton items={<Menu.Sub label='Создать'>{child}</Menu.Sub>}>Действия</DropDownButton>
	);
	const screen = await render(withItem(<Menu.Item>Акт</Menu.Item>));

	await trigger().click();
	await userEvent.keyboard('{ArrowDown}{ArrowRight}');
	await expect.element(item('Акт')).toHaveFocus();
	await screen.rerender(withItem(<Menu.Item key='new'>Счёт</Menu.Item>));

	await expect.poll(() => document.activeElement).toBe(page.getByRole('menu', { name: 'Создать' }).element());
});

test('ME-9: пункт с флажком переключается и не закрывает меню', async () => {
	const onCheckedChange = vi.fn();
	const check = (checked: boolean, disabled = false) => (
		<>
			<Menu.Item>Править</Menu.Item>
			<Menu.CheckItem checked={checked} disabled={disabled} onCheckedChange={onCheckedChange}>Город</Menu.CheckItem>
		</>
	);
	const view = (node: ReactNode) => <DropDownButton items={node}>Действия</DropDownButton>;
	const screen = await render(view(check(true)));
	const city = page.getByRole('menuitemcheckbox', { name: 'Город' });

	await trigger().click();
	await expect.element(city).toBeChecked();
	await city.click();
	// клик по самому квадратику тоже считается
	await city.click({ position: { x: 18, y: 12 } });
	expect(onCheckedChange.mock.calls).toEqual([[false], [false]]);

	await screen.rerender(view(check(false)));
	await expect.element(city).not.toBeChecked();
	await userEvent.keyboard('{Home}{ArrowDown}');
	expect(focused()).toBe('Город');
	await userEvent.keyboard('{Enter>3}{/Enter}');
	await userEvent.keyboard(' ');
	expect(onCheckedChange.mock.calls.slice(2)).toEqual([[true], [true]]);
	expect(menu().query()).not.toBeNull();

	await screen.rerender(view(check(false, true)));
	await city.click({ force: true });
	await userEvent.keyboard(' ');
	expect(onCheckedChange).toHaveBeenCalledTimes(4);
});

test('ME-9: часть страницы стала недоступной, пункт с флажком тоже', async () => {
	const onCheckedChange = vi.fn();
	const view = (disabled: boolean) => (
		<fieldset disabled={disabled}>
			<ContextMenu items={<Menu.CheckItem checked onCheckedChange={onCheckedChange}>Город</Menu.CheckItem>}>область</ContextMenu>
		</fieldset>
	);
	const screen = await render(view(false));
	const city = page.getByRole('menuitemcheckbox', { name: 'Город' });

	await page.getByText('область').click({ button: 'right' });
	await city.click();
	expect(onCheckedChange).toHaveBeenCalledOnce();

	await screen.rerender(view(true));
	await city.click({ force: true });
	expect(onCheckedChange).toHaveBeenCalledOnce();
});
