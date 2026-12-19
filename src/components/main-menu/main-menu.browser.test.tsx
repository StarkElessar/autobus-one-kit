import '#styles/tokens.css';

import { type ReactNode, StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Input } from '#components/input';
import { Menu } from '#components/menu';
import { Window } from '#components/window';
import { applyTheme } from '#storybook/themes';

import { MainMenu } from './index';

const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
/** Открытые меню, каждое названо по своему пункту. */
const menus = () => page.getByRole('menu').elements()
	.map((menu) => document.getElementById(menu.getAttribute('aria-labelledby') ?? '')?.textContent);
const focused = () => document.activeElement?.textContent;
const field = () => page.getByRole('textbox');
const isLit = (name: string) => getComputedStyle(item(name).element()).backgroundColor === 'rgb(85, 197, 243)';
const pause = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});

const onSelect = vi.fn();
const onRender = vi.fn();

/** Сообщает, что пункт отрисован. */
function Probe() {
	onRender();

	return <Menu.Item>Заявки</Menu.Item>;
}

const items = (
	<>
		<Menu.Item href='#main' current>Главная</Menu.Item>
		<Menu.Sub label='CRM'>
			<Menu.Item onSelect={onSelect}>Клиенты</Menu.Item>
			<Menu.Sub label='Ещё'>
				<Menu.Item>Архив</Menu.Item>
			</Menu.Sub>
			<Probe/>
		</Menu.Sub>
		<Menu.Sub label='Отчёты'>
			<Menu.Item>Продажи</Menu.Item>
		</Menu.Sub>
	</>
);

const example = (children: ReactNode = items) => (
	<StrictMode>
		<MainMenu aria-label='Главное меню' end={<Menu.Item>Создать задачу</Menu.Item>}>{children}</MainMenu>
		<div style={{ paddingBlockStart: 300 }}><Input aria-label='Имя'/></div>
	</StrictMode>
);

/** Палец: нажатие, отпускание, уход и клик идут одно за другим. */
const tap = (name: string) => {
	const element = item(name).element();
	const touch = { bubbles: true, pointerType: 'touch' };

	for (const type of ['pointerover', 'pointermove', 'pointerdown', 'pointerup', 'pointerout']) {
		element.dispatchEvent(new PointerEvent(type, touch));
	}

	element.dispatchEvent(new PointerEvent('click', { ...touch, detail: 1 }));
};

beforeEach(async () => {
	applyTheme('classic');
	onSelect.mockClear();
	onRender.mockClear();
	await page.viewport(1000, 700);
	// курсор остаётся там, где его бросил прошлый тест
	await userEvent.unhover(document.body);
});

test('MM-1: полоса это одна остановка Tab, в обе стороны', async () => {
	await render(
		<>
			<button type='button'>До</button>
			<MainMenu end={<Menu.Item>Создать задачу</Menu.Item>}>{items}</MainMenu>
			<button type='button'>После</button>
		</>
	);

	const path = [];

	for (const keys of ['{Tab}', '{Tab}', '{ArrowRight}', '{Tab}', '{Shift>}{Tab}{/Shift}', '{Shift>}{Tab}{/Shift}']) {
		await userEvent.keyboard(keys);
		path.push(focused());
	}

	expect(path).toEqual(['До', 'Главная', 'CRM', 'После', 'CRM', 'До']);
});

test('MM-1: Tab из открытого меню ведёт дальше и закрывает его, вернуться можно', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}');
	expect(focused()).toBe('Клиенты');

	await userEvent.keyboard('{Tab}');
	await expect.element(field()).toHaveFocus();
	expect(menus()).toEqual([]);

	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	expect(focused()).toBe('CRM');
});

test('MM-2: стрелки ходят по кругу вместе с пунктами справа', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}');

	const path = [];

	for (const key of ['ArrowLeft', 'ArrowRight', 'End', 'ArrowLeft', 'Home', 'ArrowRight']) {
		await userEvent.keyboard(`{${key}}`);
		path.push(focused());
	}

	expect(path).toEqual(['Создать задачу', 'Главная', 'Создать задачу', 'Отчёты', 'Главная', 'CRM']);
	expect(menus()).toEqual([]);
});

test('MM-2: с Alt, Ctrl и Cmd стрелки остаются браузеру', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}');

	for (const key of ['ArrowLeft', 'ArrowDown']) {
		const event = new KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true });

		item('CRM').element().dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
	}

	expect([focused(), ...menus()]).toEqual(['CRM']);
});

test('MM-4: соседний пункт недоступен: фокус на нём, меню закрыто', async () => {
	await render(example(
		<>
			<Menu.Sub label='CRM'><Menu.Item>Клиенты</Menu.Item></Menu.Sub>
			<Menu.Sub label='Отчёты' disabled><Menu.Item>Продажи</Menu.Item></Menu.Sub>
		</>
	));
	await userEvent.keyboard('{Tab}{ArrowDown}{ArrowRight}');

	expect([focused(), ...menus()]).toEqual(['Отчёты']);
});

test.each([
	['{ArrowDown}', 'Клиенты'],
	['{Enter}', 'Клиенты'],
	[' ', 'Клиенты'],
	['{ArrowUp}', 'Заявки']
])('MM-3: «%s» открывает меню и ставит на «%s»', async (key, name) => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}');
	await userEvent.keyboard(key);

	expect(menus()).toEqual(['CRM']);
	await vi.waitFor(() => {
		expect(focused()).toBe(name);
	});
});

test('MM-4: влево и вправо ведут к соседнему меню, у вложенного свой уровень', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}');

	const path = [];

	for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowRight']) {
		await userEvent.keyboard(`{${key}}`);
		path.push([focused(), ...menus()]);
	}

	expect(path).toEqual([
		['Продажи', 'Отчёты'],
		['Клиенты', 'CRM'],
		['Ещё', 'CRM'],
		['Архив', 'CRM', 'Ещё'],
		['Ещё', 'CRM'],
		['Архив', 'CRM', 'Ещё'],
		['Продажи', 'Отчёты']
	]);

	// соседний пункт без меню
	await userEvent.keyboard('{ArrowRight}');
	expect([focused(), ...menus()]).toEqual(['Создать задачу']);
});

test('MM-4: меню открыто мышью, фокус на полосе: стрелка открывает соседнее, фокус остаётся на полосе', async () => {
	await render(example());
	await item('CRM').click();
	await userEvent.keyboard('{ArrowRight}');
	expect([focused(), ...menus()]).toEqual(['Отчёты', 'Отчёты']);

	await userEvent.keyboard('{ArrowDown}');
	expect(focused()).toBe('Продажи');
});

test('MM-5: Esc закрывает по одному уровню и возвращает на полосу', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}{ArrowDown}{ArrowRight}');
	expect(focused()).toBe('Архив');

	await userEvent.keyboard('{Escape}');
	expect([focused(), ...menus()]).toEqual(['Ещё', 'CRM']);
	await userEvent.keyboard('{Escape}');
	expect([focused(), ...menus()]).toEqual(['CRM']);
});

test('MM-5: выбор с клавиатуры оставляет на полосе', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}{Enter}');

	expect(onSelect).toHaveBeenCalledOnce();
	expect([focused(), ...menus()]).toEqual(['CRM']);
});

test.each([
	['Esc', () => userEvent.keyboard('{Escape}')],
	['выбор', () => item('Клиенты').click()]
])('MM-5: пришли мышью из поля, %s возвращает в поле', async (_, leave) => {
	await render(example());
	await userEvent.click(field());
	await item('CRM').click();
	await expect.element(item('CRM')).toHaveFocus();
	await leave();

	await expect.element(field()).toHaveFocus();
	expect(menus()).toEqual([]);
});

test('MM-5: прежнее место забыто, как только фокус ушёл с полосы', async () => {
	await render(example());
	await userEvent.click(field());
	await item('CRM').click();
	await item('Клиенты').click();
	await expect.element(field()).toHaveFocus();

	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	expect(focused()).toBe('CRM');
	await userEvent.keyboard('{ArrowDown}{Escape}');
	expect(focused()).toBe('CRM');
});

test('клик мимо пунктов полосы не забирает фокус', async () => {
	await render(example());
	await userEvent.click(field());
	await userEvent.click(page.getByRole('menubar'), { position: { x: 600, y: 15 } });

	await expect.element(field()).toHaveFocus();
});

/** Пункт открывает окно. */
function WithWindow() {
	const [isOpen, setIsOpen] = useState(false);

	return (
		<>
			{example(
				<Menu.Sub label='CRM'>
					<Menu.Item
						onSelect={() => {
							setIsOpen(true);
						}}
					>
						Новая заявка
					</Menu.Item>
				</Menu.Sub>
			)}
			{isOpen && (
				<Window.Root
					title='Заявка'
					modal
					onClose={() => {
						setIsOpen(false);
					}}
				>
					<Window.Content>Текст</Window.Content>
				</Window.Root>
			)}
		</>
	);
}

test('MM-5: окно, открытое из меню, возвращает фокус в поле', async () => {
	await render(<WithWindow/>);
	await userEvent.click(field());
	await item('CRM').click();
	await item('Новая заявка').click();
	await expect.element(page.getByRole('dialog')).toBeVisible();

	await userEvent.keyboard('{Escape}');
	await expect.element(field()).toHaveFocus();
});

test('MM-6: текущая страница выделена', async () => {
	await render(example());

	await expect.element(item('Главная')).toHaveAttribute('aria-current', 'page');
	expect(getComputedStyle(item('Главная').element()).backgroundColor).toBe('rgb(63, 126, 163)');
	await expect.element(item('CRM')).not.toHaveAttribute('aria-current');
});

test('MM-7: наведение открывает и уход закрывает, но не сразу', async () => {
	await render(example());
	await item('CRM').hover();
	await pause(100);
	expect(menus()).toEqual([]);
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM']);
	});

	await item('Клиенты').hover();
	await pause(300);
	expect(menus()).toEqual(['CRM']);

	await field().hover();
	await pause(100);
	expect(menus()).toEqual(['CRM']);
	await vi.waitFor(() => {
		expect(menus()).toEqual([]);
	});
});

test('MM-7: меню открывается, и пока мышь движется по пункту', async () => {
	await render(example());

	for (let step = 0; step < 8; step++) {
		await item('CRM').hover({ position: { x: 5 + step, y: 10 } });
		await pause(40);
	}

	expect(menus()).toEqual(['CRM']);
});

test('MM-7: мышь вышла и сразу вернулась: меню то же самое', async () => {
	await render(example());
	await item('CRM').click();

	const menu = page.getByRole('menu').element();

	await field().hover();
	await item('CRM').hover();
	await pause(300);

	expect(page.getByRole('menu').element()).toBe(menu);
});

test('MM-7: мышь прошла мимо, ничего не открылось', async () => {
	await render(example());
	await item('CRM').hover();
	await field().hover();
	await pause(300);

	expect(menus()).toEqual([]);
});

test('MM-7: соседнее меню открывается сразу вместо прежнего', async () => {
	await render(example());
	await item('CRM').click();
	await item('Отчёты').hover();
	expect(menus()).toEqual(['Отчёты']);

	// пункт без меню закрывает соседа
	await item('Главная').hover();
	await vi.waitFor(() => {
		expect(menus()).toEqual([]);
	});
});

test('MM-7: мышь ушла из меню, в котором стоял фокус: он на полосе', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}');
	await item('Заявки').hover();
	await expect.element(item('Заявки')).toHaveFocus();
	await field().hover();

	await vi.waitFor(() => {
		expect(menus()).toEqual([]);
	});
	expect(focused()).toBe('CRM');
});

test('MM-8: клик открывает сразу, повторный не закрывает', async () => {
	await render(example());
	await item('CRM').click();
	expect(menus()).toEqual(['CRM']);
	await item('CRM').click();
	expect(menus()).toEqual(['CRM']);
});

test('MM-9: печатают в поле, мышь задела меню: всё достаётся полю', async () => {
	await render(example());
	await userEvent.click(field());
	await item('CRM').hover();
	expect(isLit('CRM')).toBe(true);
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM']);
	});

	await item('Клиенты').hover();
	await vi.waitFor(() => {
		expect(isLit('Клиенты')).toBe(true);
	});
	await userEvent.keyboard('Иван{Enter}');
	await item('Заявки').hover();
	await userEvent.keyboard('{ArrowLeft}ы');

	await expect.element(field()).toHaveFocus();
	await expect.element(field()).toHaveValue('Иваын');
	expect(onSelect).not.toHaveBeenCalled();
	expect([isLit('Клиенты'), isLit('Заявки')]).toEqual([false, true]);

	await userEvent.keyboard('{Escape}');
	expect(menus()).toEqual([]);
	await expect.element(field()).toHaveFocus();
});

test('MM-9: фокус в меню, мышь и стрелки ведут одну подсветку', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}');
	await item('Заявки').hover();
	expect([focused(), isLit('Клиенты'), isLit('Заявки')]).toEqual(['Заявки', false, true]);

	await userEvent.keyboard('{ArrowDown}');
	expect([focused(), isLit('Клиенты'), isLit('Заявки')]).toEqual(['Клиенты', true, false]);
	await userEvent.keyboard('{Enter}');
	expect(onSelect).toHaveBeenCalledOnce();
});

test('MM-9: пункты сменились, пока меню открыто мышью: фокус на месте', async () => {
	const withCount = (count: number) => example(
		<Menu.Sub label='CRM'>
			<Menu.Item key={count}>{`Сообщения ${String(count)}`}</Menu.Item>
		</Menu.Sub>
	);
	const screen = await render(withCount(1));

	await item('CRM').hover();
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM']);
	});
	await screen.rerender(withCount(2));
	await expect.element(item('Сообщения 2')).toBeVisible();
	await pause(50);

	expect(document.activeElement).toBe(document.body);
});

test('MM-10: касание открывает, повторное закрывает', async () => {
	await render(example());
	tap('CRM');
	await pause(300);
	expect(menus()).toEqual(['CRM']);
	tap('Отчёты');
	await vi.waitFor(() => {
		expect(menus()).toEqual(['Отчёты']);
	});
	tap('Отчёты');
	await vi.waitFor(() => {
		expect(menus()).toEqual([]);
	});
	await pause(300);
	expect(menus()).toEqual([]);
});

test('MM-10: полосу и меню листают пальцем: ничего не открылось и не закрылось', async () => {
	const swipe = (name: string) => {
		for (const type of ['pointerover', 'pointermove', 'pointerout']) {
			item(name).element().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch' }));
		}
	};

	await render(example());
	swipe('CRM');
	await pause(300);
	expect(menus()).toEqual([]);

	tap('CRM');
	await expect.element(item('Клиенты')).toBeVisible();
	swipe('Клиенты');
	await pause(300);
	expect(menus()).toEqual(['CRM']);
});

test('MM-12: закрытых меню в DOM нет, вложенных тоже', async () => {
	await render(example());

	const bar = page.getByRole('menubar').element();

	expect(bar.querySelectorAll('[role="menu"], [popover]')).toHaveLength(0);
	expect(bar.querySelectorAll('[role="menuitem"]')).toHaveLength(4);
	expect(onRender).not.toHaveBeenCalled();

	await item('CRM').hover();
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM']);
	});
	expect(onRender).toHaveBeenCalled();
	expect(bar.textContent).not.toContain('Архив');

	await field().hover();
	await vi.waitFor(() => {
		expect(bar.querySelectorAll('[role="menu"], [popover]')).toHaveLength(0);
	});
	expect(bar.querySelectorAll('[role="menuitem"]')).toHaveLength(4);
});

test('клик мимо закрывает меню и оставляет фокус там, куда кликнули', async () => {
	await render(example());
	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}');
	await userEvent.click(field());

	expect(menus()).toEqual([]);
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	expect(focused()).toBe('CRM');
});

test('MM-11: длинное меню не выше 80% экрана и полосу не накрывает', async () => {
	await render(example(
		<Menu.Sub label='Справочники'>
			{Array.from({ length: 60 }, (_, index) => <Menu.Item key={index}>{`Справочник ${String(index)}`}</Menu.Item>)}
		</Menu.Sub>
	));
	await userEvent.keyboard('{Tab}{ArrowUp}');
	await vi.waitFor(() => {
		expect(focused()).toBe('Справочник 59');
	});

	const popup = document.querySelector('[popover]') as HTMLElement;
	const { top, height } = popup.getBoundingClientRect();

	expect(height).toBeLessThanOrEqual(560);
	expect(height).toBeGreaterThan(550);
	expect(top).toBeGreaterThanOrEqual(item('Справочники').element().getBoundingClientRect().bottom);
	expect(popup.scrollTop).toBeGreaterThan(0);
});

test('MM-11: на узком экране пункты листаются, правые на виду', async () => {
	await page.viewport(400, 700);
	await render(example(Array.from({ length: 12 }, (_, index) => <Menu.Item key={index}>{`Раздел ${String(index)}`}</Menu.Item>)));

	const bar = page.getByRole('menubar').element();

	expect(bar.getBoundingClientRect().width).toBeLessThanOrEqual(400);
	expect(bar.querySelectorAll('button[aria-hidden]')).toHaveLength(2);
	expect(item('Создать задачу').element().getBoundingClientRect().right).toBeLessThanOrEqual(400);

	await userEvent.keyboard('{Tab}{End}{ArrowLeft}');
	const { right } = item('Раздел 11').element().getBoundingClientRect();

	expect(right).toBeLessThanOrEqual(item('Создать задачу').element().getBoundingClientRect().left);
});

test('MM-1: пункт с фокусом исчез: фокус на том, что встал на его место, Tab работает', async () => {
	const withEnd = (name: string) => (
		<>
			<MainMenu end={<Menu.Item key={name}>{name}</Menu.Item>}>{items}</MainMenu>
			<Input aria-label='Имя'/>
		</>
	);
	const screen = await render(withEnd('Войти'));

	await item('Войти').click();
	await screen.rerender(withEnd('Выйти'));
	await vi.waitFor(() => {
		expect(focused()).toBe('Выйти');
	});

	await userEvent.keyboard('{Tab}');
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
	expect(focused()).toBe('Выйти');
});

test('MM-1: меню с фокусом стало недоступно: фокус на его пункте', async () => {
	const withSub = (disabled: boolean) => example(
		<>
			<Menu.Item>Главная</Menu.Item>
			<Menu.Sub label='CRM' disabled={disabled}><Menu.Item>Клиенты</Menu.Item></Menu.Sub>
		</>
	);
	const screen = await render(withSub(false));

	await userEvent.keyboard('{Tab}{ArrowRight}{ArrowDown}');
	expect(focused()).toBe('Клиенты');
	await screen.rerender(withSub(true));

	await vi.waitFor(() => {
		expect([focused(), ...menus()]).toEqual(['CRM']);
	});
});

test('MM-1: пункт исчез из открытого меню: фокус остаётся в меню', async () => {
	const withItem = (hasItem: boolean) => example(
		<Menu.Sub label='CRM'>
			{hasItem && <Menu.Item>Клиенты</Menu.Item>}
			<Menu.Item>Заявки</Menu.Item>
		</Menu.Sub>
	);
	const screen = await render(withItem(true));

	await userEvent.keyboard('{Tab}{ArrowDown}');
	await screen.rerender(withItem(false));

	await expect.element(page.getByRole('menu')).toHaveFocus();
});

test('MM-1: пункт исчез, пока фокус в поле: он там и остаётся', async () => {
	const screen = await render(example());

	await userEvent.keyboard('{Tab}{Tab}');
	await expect.element(field()).toHaveFocus();
	await screen.rerender(example(<Menu.Item>Одна</Menu.Item>));
	await pause(50);
	await expect.element(field()).toHaveFocus();

	(document.activeElement as HTMLElement).blur();
	await screen.rerender(example());
	await pause(50);
	expect(document.activeElement).toBe(document.body);
});

test('MM-1: и на узком экране одна остановка, в обе стороны', async () => {
	await page.viewport(260, 700);
	await render(
		<>
			<button type='button'>До</button>
			<MainMenu end={<Menu.Item>Создать задачу</Menu.Item>}>{items}</MainMenu>
			<button type='button'>После</button>
		</>
	);

	const path = [];

	for (const keys of ['{Tab}', '{Tab}', '{ArrowRight}', '{Tab}', '{Shift>}{Tab}{/Shift}', '{Shift>}{Tab}{/Shift}']) {
		await userEvent.keyboard(keys);
		path.push(focused());
	}

	expect(path).toEqual(['До', 'Главная', 'CRM', 'После', 'CRM', 'До']);
});

test('MM-7: мышь зашла на недоступного соседа: меню закрылось после паузы, фокус на полосе', async () => {
	await render(example(
		<>
			<Menu.Sub label='CRM'><Menu.Item>Клиенты</Menu.Item></Menu.Sub>
			<Menu.Sub label='Отчёты' disabled><Menu.Item>Продажи</Menu.Item></Menu.Sub>
		</>
	));
	await userEvent.keyboard('{Tab}{ArrowDown}');
	expect(focused()).toBe('Клиенты');
	await item('Отчёты').hover({ force: true });
	expect(menus()).toEqual(['CRM']);

	await vi.waitFor(() => {
		expect(menus()).toEqual([]);
	});
	expect(focused()).toBe('CRM');
});

test('MM-7: мышь ушла на пустое место полосы: меню закрылось', async () => {
	await render(example());
	await item('CRM').hover();
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM']);
	});
	await page.getByRole('menubar').hover({ position: { x: 600, y: 15 } });

	await vi.waitFor(() => {
		expect(menus()).toEqual([]);
	});
});

test('MM-9: Esc во вложенном меню, открытом наведением, оставляет фокус в поле', async () => {
	await render(example());
	await userEvent.click(field());
	await item('CRM').hover();
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM']);
	});
	await item('Ещё').hover();
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM', 'Ещё']);
	});

	await userEvent.keyboard('{Escape}');
	expect(menus()).toEqual(['CRM']);
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	expect(menus()).toEqual([]);
	await expect.element(field()).toHaveFocus();
});

test('MM-10: палец задержался и чуть сдвинулся: меню всё равно открыто', async () => {
	await render(example());

	const element = item('CRM').element();
	const fire = (type: string) => {
		element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', detail: type === 'click' ? 1 : 0 }));
	};

	for (const type of ['pointerover', 'pointerdown', 'pointermove']) {
		fire(type);
	}

	await pause(300);
	expect(menus()).toEqual([]);

	for (const type of ['pointerup', 'pointerout', 'click']) {
		fire(type);
	}

	await pause(300);
	expect(menus()).toEqual(['CRM']);
});

test('MM-5: нажали мимо пунктов, потом пришли с клавиатуры: Esc оставляет на полосе', async () => {
	await render(example());
	await userEvent.click(field());
	await userEvent.click(page.getByRole('menubar'), { position: { x: 600, y: 15 } });
	await userEvent.keyboard('{Shift>}{Tab}{/Shift}{ArrowRight}{ArrowDown}{Escape}');

	expect([focused(), ...menus()]).toEqual(['CRM']);
});

test('MM-11: стрелка у края погасла: нажатие на неё не забирает фокус', async () => {
	await page.viewport(260, 700);
	await render(example());
	await userEvent.click(field());

	const back = page.getByRole('menubar').element().querySelector('button[aria-hidden]');

	await vi.waitFor(() => {
		expect(back?.ariaDisabled).toBe('true');
	});
	await userEvent.click(back as Element, { force: true });
	await expect.element(field()).toHaveFocus();
});

test('MM-11: открылось меню с текущей страницей: полоса стоит на месте', async () => {
	const withCurrent = (end: string) => (
		<MainMenu end={<Menu.Item>{end}</Menu.Item>}>
			<Menu.Item>Главная</Menu.Item>
			<Menu.Item>Заказы и билеты</Menu.Item>
			<Menu.Sub label='CRM'>
				<Menu.Item current>Очень длинное название открытой страницы</Menu.Item>
			</Menu.Sub>
			<Menu.Item>Отчёты за всё время</Menu.Item>
		</MainMenu>
	);

	await page.viewport(330, 700);

	const screen = await render(withCurrent('Задачи: 1'));

	await item('CRM').hover();
	await vi.waitFor(() => {
		expect(menus()).toEqual(['CRM']);
	});

	const { left } = item('CRM').element().getBoundingClientRect();

	await screen.rerender(withCurrent('Задачи: 2'));
	await pause(50);
	expect(item('CRM').element().getBoundingClientRect().left).toBe(left);
});

test('MM-7: мышь стоит в меню на разделителе: меню открыто', async () => {
	await render(example(
		<Menu.Sub label='CRM'>
			<Menu.Item>Клиенты</Menu.Item>
			<Menu.Separator/>
			<Menu.Item>Заявки</Menu.Item>
		</Menu.Sub>
	));
	await item('CRM').click();
	await page.getByRole('separator').hover();
	await pause(400);

	expect(menus()).toEqual(['CRM']);
});

test('MM-10: палец листает меню: вложенное остаётся открытым', async () => {
	await render(example());
	tap('CRM');
	await expect.element(item('Ещё')).toBeVisible();
	tap('Ещё');
	await expect.element(item('Архив')).toBeVisible();

	item('Клиенты').element().dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'touch' }));
	await pause(500);
	expect(menus()).toEqual(['CRM', 'Ещё']);
});

test('MM-8: браузер не фокусирует кнопку по клику: стрелки всё равно в меню, Esc возвращает в поле', async () => {
	await render(example());
	await field().click();
	item('CRM').element().addEventListener('mousedown', (event) => {
		event.preventDefault();
	});
	await item('CRM').click();
	await expect.poll(menus).toEqual(['CRM']);
	await userEvent.keyboard('{ArrowDown}');
	expect(focused()).toBe('Клиенты');

	await userEvent.keyboard('{Escape}');
	await expect.element(field()).toHaveFocus();
});

test('MM-13: прокрутка страницы меню не закрывает', async () => {
	await render(<div style={{ blockSize: 3000 }}>{example()}</div>);
	await item('CRM').click();
	window.scrollTo(0, 40);
	await pause(100);
	expect(menus()).toEqual(['CRM']);
	expect(page.getByRole('menu').element().getBoundingClientRect().top)
		.toBeCloseTo(item('CRM').element().getBoundingClientRect().bottom, -1);
	window.scrollTo(0, 0);
});
