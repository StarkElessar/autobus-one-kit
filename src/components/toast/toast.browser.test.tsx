import '#styles/tokens.css';

import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { showAlert } from '#components/dialog';
import { DropDownButton } from '#components/drop-down-button';
import { KitProvider } from '#components/kit-provider';
import { Menu } from '#components/menu';
import { Window } from '#components/window';
import { applyTheme } from '#storybook/themes';

import { showToast, ToastKind } from './index';

const card = (text: string) => page.getByText(text, { exact: true });
const getCard = (text: string) => card(text).element().closest('[data-kind]') as HTMLElement;
const buttonOf = (name: string) => page.getByRole('button', { name, exact: true });

/** Видно и достаётся мыши. */
const isOnTop = (text: string) => {
	const { left, top, width, height } = getCard(text).getBoundingClientRect();

	return getCard(text).contains(document.elementFromPoint(left + width / 2, top + height / 2));
};

const closers: (() => void)[] = [];

const toast = (content: string, duration?: number | null) => {
	const close = showToast({ kind: ToastKind.Success, content, duration });

	closers.push(close);

	return close;
};

const renderPage = (children?: React.ReactNode) => render(
	<StrictMode><KitProvider><button type='button'>Страница</button>{children}</KitProvider></StrictMode>
);

beforeEach(async () => {
	applyTheme('classic');
	await page.viewport(1000, 700);
});

afterEach(() => {
	vi.useRealTimers();

	for (const close of closers.splice(0)) {
		close();
	}
});

test('TS-1: справа сверху, новые под прежними, шириной 300px', async () => {
	await renderPage();
	toast('Первое');
	toast('Второе');
	await expect.element(card('Второе')).toBeVisible();

	const [first, second] = [getCard('Первое').getBoundingClientRect(), getCard('Второе').getBoundingClientRect()];

	expect([first.top, first.right, first.width]).toEqual([12, 988, 300]);
	expect(second.top).toBe(first.bottom + 9);
});

test('TS-1: тень не обрезана: внутри прокрутки ей хватает места слева и снизу', async () => {
	await renderPage();
	toast('Сохранено');
	await expect.element(card('Сохранено')).toBeVisible();

	const element = getCard('Сохранено');
	const [, , y = 0, blur = 0] = getComputedStyle(element).boxShadow.replace(/rgb.*?\)/, '0').split(' ').map(parseFloat);
	const box = element.getBoundingClientRect();
	const host = element.parentElement?.getBoundingClientRect() ?? new DOMRect();

	expect([y, blur]).toEqual([8, 16]);
	expect(box.left - host.left).toBeGreaterThanOrEqual(blur);
	expect(host.bottom - box.bottom).toBeGreaterThanOrEqual(y + blur);
});

test('TS-1: рядом с уведомлением страница работает', async () => {
	const onClick = vi.fn();

	await renderPage(<button type='button' style={{ position: 'fixed', top: 0, right: 0 }} onClick={onClick}>Угол</button>);
	toast('Сохранено');
	await expect.element(card('Сохранено')).toBeVisible();
	await userEvent.click(document.documentElement, { position: { x: 995, y: 5 }, force: true });

	expect(onClick).toHaveBeenCalledOnce();
});

test('TS-1: над модальным окном, сообщением и меню видно и работает', async () => {
	function Example() {
		const [isOpen, setIsOpen] = useState(false);

		return (
			<>
				<div style={{ position: 'fixed', top: 0, right: 100 }}>
					<DropDownButton items={Array.from({ length: 9 }, (_, index) => <Menu.Item key={index}>Акт</Menu.Item>)}>
						Создать
					</DropDownButton>
				</div>
				<button
					type='button'
					onClick={() => {
						setIsOpen(true);
					}}
				>
					Открыть
				</button>
				{isOpen && (
					<Window.Root
						title='Окно'
						modal
						width={1000}
						height={700}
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

	await renderPage(<Example/>);
	toast('До окна', null);
	(buttonOf('Создать').element() as HTMLElement).click();
	// меню встало под кнопку, то есть туда же, где уведомление
	await expect.poll(() => page.getByRole('menu').element().getBoundingClientRect().left).toBeGreaterThan(700);
	await expect.poll(() => isOnTop('До окна')).toBe(true);

	const element = getCard('До окна');

	await userEvent.keyboard('{Escape}');
	await buttonOf('Открыть').click();
	await expect.element(page.getByRole('dialog')).toBeVisible();
	await expect.poll(() => isOnTop('До окна')).toBe(true);
	// переехало, а не создано заново: иначе пять секунд пошли бы сначала
	expect(getCard('До окна')).toBe(element);

	toast('При окне', null);
	await expect.poll(() => isOnTop('При окне')).toBe(true);
	await card('При окне').click();
	expect(card('При окне').query()).toBeNull();
	await expect.element(page.getByRole('dialog')).toBeVisible();

	const answer = showAlert({ title: 'Готово' });

	await expect.element(page.getByRole('alertdialog')).toBeVisible();
	await expect.poll(() => isOnTop('До окна')).toBe(true);
	await userEvent.keyboard('{Enter}');
	await answer;
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
	await expect.poll(() => isOnTop('До окна')).toBe(true);
	expect(getCard('До окна')).toBe(element);
});

test('TS-1: много уведомлений прокручиваются, а не уходят за экран', async () => {
	await renderPage();

	for (let index = 0; index < 20; index++) {
		toast(`Строка ${String(index)}`);
	}

	await expect.element(card('Строка 19')).toBeInTheDocument();

	const host = getCard('Строка 0').parentElement;

	expect(host?.getBoundingClientRect().bottom).toBeLessThanOrEqual(700);
	expect(host?.scrollHeight).toBeGreaterThan(700);
});

test('TS-2: у каждого вида свой цвет и иконка', async () => {
	await renderPage();

	for (const kind of Object.values(ToastKind)) {
		closers.push(showToast({ kind, content: kind }));
	}

	await expect.element(card('info')).toBeVisible();

	const cards = Object.values(ToastKind).map(getCard);

	expect(cards.map((element) => getComputedStyle(element).backgroundColor))
		.toEqual(['rgb(81, 163, 81)', 'rgb(189, 54, 47)', 'rgb(248, 148, 6)', 'rgb(47, 150, 180)']);
	expect(new Set(cards.map((element) => element.querySelector('path')?.getAttribute('d'))).size).toBe(4);
	expect(getComputedStyle(cards[0] as Element).fontSize).toBe('14px');
});

/** Часы стоят, пока их не передвинут. */
const stopClock = () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
};

const move = async (milliseconds: number) => {
	vi.advanceTimersByTime(milliseconds);
	// даёт React перерисовать
	await new Promise(requestAnimationFrame);
};

test('TS-3: исчезает через 5 секунд', async () => {
	await renderPage();
	stopClock();
	toast('Сохранено');
	await expect.element(card('Сохранено')).toBeVisible();
	await move(4900);
	expect(card('Сохранено').query()).not.toBeNull();

	await move(200);
	expect(card('Сохранено').query()).toBeNull();
});

test.each([
	['мышью', () => card('Сохранено').hover(), () => userEvent.unhover(card('Сохранено'))],
	['фокусом', () => userEvent.tab(), () => userEvent.tab({ shift: true })]
])('TS-3: под %s не исчезает, потом ждёт секунду', async (_, enter, leave) => {
	await renderPage();
	stopClock();
	toast('Сохранено');
	await expect.element(card('Сохранено')).toBeVisible();
	(buttonOf('Страница').element() as HTMLElement).focus();
	await move(4000);
	await enter();
	await move(60_000);
	expect(card('Сохранено').query()).not.toBeNull();

	await leave();
	await move(900);
	expect(card('Сохранено').query()).not.toBeNull();
	await move(200);
	expect(card('Сохранено').query()).toBeNull();
});

test('TS-3: другой KitProvider подхватил уведомление, время не началось заново', async () => {
	const second = <KitProvider key='second'>2</KitProvider>;
	const screen = await render(<><KitProvider key='first'>1</KitProvider>{second}</>);

	stopClock();
	toast('Сохранено');
	await expect.element(card('Сохранено')).toBeVisible();
	await move(4000);
	await screen.rerender(<>{second}</>);
	await expect.element(card('Сохранено')).toBeVisible();

	await move(1100);
	expect(card('Сохранено').query()).toBeNull();
});

test('TS-4: с duration: null остаётся, и после ухода мыши тоже', async () => {
	await renderPage();
	stopClock();
	toast('Рейс заблокирован', null);
	await card('Рейс заблокирован').hover();
	await userEvent.unhover(card('Рейс заблокирован'));
	await move(600_000);

	expect(card('Рейс заблокирован').query()).not.toBeNull();
});

test('TS-5: клик закрывает, ссылка внутри при этом срабатывает', async () => {
	await renderPage();
	toast('Сохранено', null);
	await card('Сохранено').click();
	expect(card('Сохранено').query()).toBeNull();

	closers.push(showToast({ kind: ToastKind.Info, content: <a href='#order'>Открыть счёт</a>, duration: null }));
	await page.getByRole('link').click();
	expect(window.location.hash).toBe('#order');
	expect(page.getByRole('link').query()).toBeNull();
	window.history.replaceState(null, '', window.location.pathname + window.location.search);
});

test('TS-5: с клавиатуры закрывает крестик, фокус возвращается', async () => {
	await renderPage();
	toast('Сохранено', null);
	await expect.element(card('Сохранено')).toBeVisible();
	(buttonOf('Страница').element() as HTMLElement).focus();
	expect(getComputedStyle(buttonOf('Закрыть').element()).opacity).toBe('0');

	await userEvent.tab();
	await expect.element(buttonOf('Закрыть')).toHaveFocus();
	expect(getComputedStyle(buttonOf('Закрыть').element()).opacity).toBe('1');

	await userEvent.keyboard('{Enter}');
	expect(card('Сохранено').query()).toBeNull();
	expect(document.activeElement).toBe(buttonOf('Страница').element());
});

test('TS-5: клик по уведомлению не доходит до страницы', async () => {
	const onClick = vi.fn();

	await render(<div onClick={onClick}><KitProvider>Страница</KitProvider></div>);
	toast('Сохранено', null);
	await card('Сохранено').click();

	expect(onClick).not.toHaveBeenCalled();
});

test('TS-6: функция закрывает именно своё уведомление, второй вызов ничего не делает', async () => {
	await renderPage();

	const close = toast('Одинаковые');

	toast('Одинаковые');
	await expect.poll(() => card('Одинаковые').elements().length).toBe(2);

	const second = card('Одинаковые').elements()[1];

	close();
	close();
	await expect.poll(() => card('Одинаковые').elements()).toEqual([second]);
});

test('TS-7: место для чтения есть заранее, фокус не переезжает', async () => {
	await renderPage();
	(buttonOf('Страница').element() as HTMLElement).focus();

	const live = document.querySelector('[aria-live="polite"]');

	expect(live?.matches(':popover-open')).toBe(true);
	toast('Сохранено');
	await expect.element(card('Сохранено')).toBeVisible();
	expect(live?.contains(getCard('Сохранено'))).toBe(true);
	expect(document.activeElement).toBe(buttonOf('Страница').element());
});

test('TS-8: без KitProvider об ошибке говорит консоль', async () => {
	const onError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

	toast('Сохранено');
	await expect.poll(() => onError.mock.calls.flat().map(String)).toEqual(['Error: Показать нечем: на странице нет KitProvider']);
	onError.mockRestore();
});

test('HTML в строке остаётся текстом', async () => {
	await renderPage();
	toast('<b>жирный</b>');

	await expect.element(card('<b>жирный</b>')).toBeVisible();
});

test('KitProvider исчез: места для уведомлений тоже нет', async () => {
	const screen = await renderPage(<Window.Root title='Окно' modal onClose={vi.fn()}>Текст</Window.Root>);

	await screen.unmount();
	await new Promise(requestAnimationFrame);

	expect(document.querySelector('[aria-live="polite"]')).toBeNull();
});
