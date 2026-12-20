import '#styles/tokens.css';

import { StrictMode, useEffect, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { DropDownButton } from '#components/drop-down-button';
import { KitProvider } from '#components/kit-provider';
import { Menu } from '#components/menu';
import { Window } from '#components/window';
import { applyTheme } from '#storybook/themes';

import { showAlert, showChoice, showConfirm } from './index';

const dialog = () => page.getByRole('alertdialog');
const buttonOf = (name: string) => page.getByRole('button', { name, exact: true });
const clickOutside = () => userEvent.click(document.documentElement, { position: { x: 5, y: 5 }, force: true });

/** Чем завершился вызов. Пока не завершился, `undefined`. */
const track = (promise: Promise<unknown>) => {
	const settled = vi.fn();

	promise.then((value) => {
		settled('ответ', value);
	}, (error: unknown) => {
		settled('ошибка', (error as Error).message);
	});

	return () => settled.mock.calls[0];
};

const renderPage = () => render(
	<StrictMode><KitProvider><button type='button'>Страница</button></KitProvider></StrictMode>
);

beforeEach(async () => {
	applyTheme('classic');
	await page.viewport(1000, 700);
});

test('DG-1: по центру экрана, страница недоступна', async () => {
	await renderPage();

	const result = track(showAlert({ title: 'Готово' }));

	await expect.element(dialog()).toBeVisible();

	const { left, top, width, height } = dialog().element().getBoundingClientRect();

	expect([left + width / 2, top + height / 2]).toEqual([500, 350]);
	expect(width).toBe(384);
	expect(dialog().element().matches(':modal')).toBe(true);

	await buttonOf('ОК').click();
	await expect.poll(result).toEqual(['ответ', undefined]);
});

test('DG-1: над модальным окном и открытым в нём меню', async () => {
	await render(
		<KitProvider>
			<Window.Root title='Окно' modal width={800} height={600} onClose={vi.fn()}>
				<DropDownButton items={<Menu.Item>Акт</Menu.Item>}>Создать</DropDownButton>
			</Window.Root>
		</KitProvider>
	);
	await buttonOf('Создать').click();

	const result = track(showAlert({ title: 'Готово' }));

	await expect.element(dialog()).toBeVisible();
	expect(page.getByRole('menu').query()).toBeNull();
	expect(dialog().element().contains(document.elementFromPoint(500, 350))).toBe(true);

	await userEvent.keyboard('{Escape}');
	await expect.poll(result).toBeDefined();
	await expect.element(page.getByRole('dialog')).toBeVisible();
	expect(document.activeElement).toBe(buttonOf('Создать').element());
});

test('DG-2, вид: иконка, заголовок, текст и кнопки сверху вниз по центру', async () => {
	await renderPage();

	const result = track(showConfirm({ title: 'Внимание', content: 'Удалить запись?', icon: 'warning' }));

	await expect.element(dialog()).toHaveAccessibleName('Внимание');
	await expect.element(dialog()).toHaveAccessibleDescription('Удалить запись?');
	expect(page.getByText('Удалить запись?').element().hasAttribute('tabindex')).toBe(false);

	// внутри лежит и место для уведомлений
	const parts = [...dialog().element().children].filter((child) => !child.matches('[popover]'));
	const tops = parts.map((part) => part.getBoundingClientRect().top);

	expect(parts).toHaveLength(4);
	expect([...tops].sort((a, b) => a - b)).toEqual(tops);

	for (const part of parts) {
		const { left, width } = part.getBoundingClientRect();

		expect(left + width / 2).toBeCloseTo(500, 0);
	}

	expect(getComputedStyle(dialog().element()).padding).toBe('30px 21px 18px');

	const [icon, title, content] = parts.map((part) => getComputedStyle(part));

	expect([icon?.width, icon?.borderWidth, icon?.color]).toEqual(['66px', '3px', 'rgb(255, 187, 91)']);
	expect([title?.fontSize, title?.fontWeight, content?.fontSize]).toEqual(['22.5px', '600', '13.5px']);
	await buttonOf('Да').click();
	await expect.poll(result).toBeDefined();
});

test('DG-2: длинный текст прокручивается, кнопки видны', async () => {
	await renderPage();

	const result = track(showAlert({ title: 'Ошибки', content: <div style={{ height: 3000 }}>Много</div> }));

	await expect.element(dialog()).toBeVisible();

	const { top, bottom } = dialog().element().getBoundingClientRect();

	expect([top, bottom]).toEqual([0, 700]);
	expect(buttonOf('ОК').element().getBoundingClientRect().bottom).toBeLessThan(700);

	await userEvent.tab({ shift: true });
	expect(document.activeElement?.textContent).toBe('Много');
	expect(document.activeElement?.getAttribute('tabindex')).toBe('0');
	await buttonOf('ОК').click();
	await expect.poll(result).toBeDefined();
});

test('DG-2: на низком экране текст не сжимается в ноль, сообщение прокручивается целиком', async () => {
	await page.viewport(400, 150);
	await renderPage();

	const content = <div data-testid='text' style={{ height: 300 }}>Много</div>;
	const result = track(showAlert({ title: 'Ошибка', icon: 'error', content }));

	await expect.element(dialog()).toBeVisible();
	expect(page.getByTestId('text').element().parentElement?.clientHeight).toBe(30);
	await buttonOf('ОК').click();
	await expect.poll(result).toBeDefined();
});

test('DG-2: экран стал ниже при открытом сообщении, до текста можно дойти с клавиатуры', async () => {
	await renderPage();

	const result = track(showAlert({ title: 'Ошибка', content: <div data-testid='text' style={{ height: 300 }}>Много</div> }));

	await expect.element(dialog()).toBeVisible();

	const content = page.getByTestId('text').element().parentElement;

	expect(content?.hasAttribute('tabindex')).toBe(false);
	await page.viewport(1000, 300);
	await expect.poll(() => content?.getAttribute('tabindex')).toBe('0');
	await buttonOf('ОК').click();
	await expect.poll(result).toBeDefined();
});

test('DG-3: без icon иконки нет', async () => {
	await renderPage();

	const result = track(showAlert({ title: 'Готово' }));

	await expect.element(dialog()).toBeVisible();
	expect(dialog().element().querySelector('[data-icon]')).toBeNull();
	await userEvent.keyboard('{Enter}');
	await expect.poll(result).toBeDefined();
});

test.each([
	['Esc', () => userEvent.keyboard('{Escape}')],
	['клик мимо', clickOutside]
])('DG-4: %s закрывает без выбора', async (_, close) => {
	await renderPage();

	const results = [
		track(showConfirm({ title: 'Удалить?' })),
		track(showChoice({ title: 'Что создать?', choices: [{ value: 1, text: 'Акт' }] })),
		track(showAlert({ title: 'Готово' }))
	];

	for (const [index, value] of [false, null, undefined].entries()) {
		await expect.element(dialog()).toBeVisible();
		await close();
		await expect.poll(() => results[index]?.()).toEqual(['ответ', value]);
	}
});

test('DG-4: с dismissible: false закрывает только кнопка', async () => {
	await renderPage();

	const result = track(showConfirm({ title: 'Удалить?', dismissible: false }));

	await expect.element(dialog()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await clickOutside();
	await expect.element(dialog()).toBeVisible();
	expect(result()).toBeUndefined();

	await buttonOf('Отмена').click();
	await expect.poll(result).toEqual(['ответ', false]);
});

test('DG-4: клик по самому сообщению и выделение текста наружу не закрывают', async () => {
	await renderPage();

	const result = track(showAlert({ title: 'Готово', content: 'Номер 12345' }));

	await expect.element(dialog()).toBeVisible();

	const { left, top } = dialog().element().getBoundingClientRect();

	await userEvent.click(dialog(), { position: { x: 5, y: 5 } });
	await userEvent.dragAndDrop(document.documentElement, document.documentElement, {
		sourcePosition: { x: left + 5, y: top + 5 },
		targetPosition: { x: 5, y: 5 },
		force: true
	});
	// и обратно: нажали снаружи, отпустили на сообщении
	await userEvent.dragAndDrop(document.documentElement, document.documentElement, {
		sourcePosition: { x: 5, y: 5 },
		targetPosition: { x: left + 5, y: top + 5 },
		force: true
	});
	await expect.element(dialog()).toBeVisible();
	expect(result()).toBeUndefined();

	await buttonOf('ОК').click();
	await expect.poll(result).toBeDefined();
});

test('DG-5: фокус на подтверждении, после закрытия там, где был', async () => {
	await renderPage();
	(buttonOf('Страница').element() as HTMLElement).focus();

	const result = track(showConfirm({ title: 'Удалить?' }));

	await expect.element(buttonOf('Да')).toHaveFocus();
	await userEvent.tab();
	await expect.element(buttonOf('Отмена')).toHaveFocus();
	await userEvent.keyboard('{Enter}');
	await expect.poll(result).toEqual(['ответ', false]);
	expect(document.activeElement).toBe(buttonOf('Страница').element());
});

test('DG-5: с focusCancel фокус на отмене', async () => {
	await renderPage();

	const result = track(showConfirm({ title: 'Удалить?', focusCancel: true }));

	await expect.element(buttonOf('Отмена')).toHaveFocus();
	await expect.poll(() => getComputedStyle(buttonOf('Отмена').element()).boxShadow).toContain('0px 0px 0px 3px');
	expect(getComputedStyle(buttonOf('Отмена').element()).boxShadow).not.toContain('rgba(0, 0, 0, 0)');
	await buttonOf('Да').click();
	await expect.poll(result).toEqual(['ответ', true]);
});

test('DG-5: Enter, который держат с прошлого нажатия, сообщение не закрывает', async () => {
	const onAnswer = vi.fn();

	await render(
		<KitProvider>
			<Button onClick={() => void showAlert({ title: 'Не заполнено' }).then(onAnswer)}>Сохранить</Button>
		</KitProvider>
	);
	(buttonOf('Сохранить').element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter>5/}');
	await expect.element(dialog()).toBeVisible();
	expect(onAnswer).not.toHaveBeenCalled();

	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onAnswer.mock.calls.length).toBe(1);
});

test('DG-6: сообщения показываются по одному, по порядку', async () => {
	await renderPage();
	(buttonOf('Страница').element() as HTMLElement).focus();

	const results = [track(showConfirm({ title: 'Первый?' })), track(showConfirm({ title: 'Второй?', focusCancel: true }))];

	await expect.element(dialog()).toHaveAccessibleName('Первый?');
	expect(dialog().elements()).toHaveLength(1);
	await buttonOf('Да').click();
	await expect.poll(() => results[0]?.()).toEqual(['ответ', true]);
	expect(results[1]?.()).toBeUndefined();

	await expect.element(dialog()).toHaveAccessibleName('Второй?');
	await expect.element(buttonOf('Отмена')).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => results[1]?.()).toEqual(['ответ', false]);
	expect(document.activeElement).toBe(buttonOf('Страница').element());
});

test('DG-7: одинаковые ошибки показываются один раз, а закрытая может появиться снова', async () => {
	await renderPage();

	const fail = () => showAlert({ title: 'Ошибка', content: 'Нет связи', icon: 'error' });
	const explicit = { title: 'Ошибка', content: 'Нет связи', icon: 'error', dismissible: true } as const;
	const results = [
		track(fail()),
		track(showAlert(explicit)),
		track(showAlert({ title: 'Ошибка', content: 'Другая' })),
		track(fail())
	];

	await expect.element(dialog()).toHaveAccessibleDescription('Нет связи');
	await buttonOf('ОК').click();
	await expect.poll(() => [results[0]?.(), results[1]?.(), results[3]?.()]).toEqual(Array(3).fill(['ответ', undefined]));

	await expect.element(dialog()).toHaveAccessibleDescription('Другая');
	await buttonOf('ОК').click();
	await expect.poll(() => dialog().query()).toBeNull();

	const again = track(fail());

	await expect.element(dialog()).toHaveAccessibleDescription('Нет связи');
	await buttonOf('ОК').click();
	await expect.poll(again).toBeDefined();
});

test('DG-7: вопросы и сообщения с разметкой показываются каждый раз', async () => {
	await renderPage();

	const results = [
		track(showConfirm({ title: 'Удалить?' })),
		track(showConfirm({ title: 'Удалить?' })),
		track(showAlert({ title: 'Готово', content: <b>1</b> })),
		track(showAlert({ title: 'Готово', content: <b>1</b> }))
	];

	for (const result of results) {
		await expect.element(dialog()).toBeVisible();
		expect(result()).toBeUndefined();
		await userEvent.keyboard('{Enter}');
		await expect.poll(result).toBeDefined();
	}
});

test('DG-8: без KitProvider вызов завершается ошибкой, следующий после подключения работает', async () => {
	const result = track(showAlert({ title: 'Готово' }));

	await expect.poll(result).toEqual(['ошибка', 'Показать нечем: на странице нет KitProvider']);

	await renderPage();

	const next = track(showAlert({ title: 'Готово' }));

	await expect.element(dialog()).toBeVisible();
	await userEvent.keyboard('{Enter}');
	await expect.poll(next).toEqual(['ответ', undefined]);
});

test('DG-8: вызов из эффекта страницы, до подключения KitProvider, работает', async () => {
	const settled = vi.fn();

	function Page() {
		useEffect(() => {
			showAlert({ title: 'Добро пожаловать' }).then(settled, settled);
		}, []);

		return null;
	}

	await render(<StrictMode><KitProvider><Page/></KitProvider></StrictMode>);
	await expect.element(dialog()).toBeVisible();
	expect(settled).not.toHaveBeenCalled();
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => settled.mock.calls[0]).toEqual([undefined]);
});

test('DG-9: два KitProvider рядом: рисует первый, а когда он исчез, второй', async () => {
	const first = <KitProvider key='first' messages={{ ok: { ru: 'Первый' } }}>1</KitProvider>;
	const second = <KitProvider key='second' messages={{ ok: { ru: 'Второй' } }}>2</KitProvider>;
	const screen = await render(first);
	const result = track(showAlert({ title: 'Готово' }));

	await expect.element(buttonOf('Первый')).toBeVisible();
	await screen.rerender(<>{first}{second}</>);
	expect(dialog().elements()).toHaveLength(1);
	await expect.element(buttonOf('Первый')).toBeVisible();

	await screen.rerender(<>{second}</>);
	await expect.element(buttonOf('Второй')).toBeVisible();
	expect(result()).toBeUndefined();
	await userEvent.keyboard('{Enter}');
	await expect.poll(result).toBeDefined();
});

test('DG-9: KitProvider исчез: открытое и ждущие завершились без выбора', async () => {
	const screen = await renderPage();
	const results = [track(showConfirm({ title: 'Первый?' })), track(showConfirm({ title: 'Второй?' }))];

	await expect.element(dialog()).toBeVisible();
	await screen.unmount();

	await expect.poll(() => results.map((result) => result())).toEqual([['ответ', false], ['ответ', false]]);
});

test('DG-10: HTML в строке остаётся текстом, разметка React работает', async () => {
	await renderPage();

	const results = [
		track(showAlert({ title: 'Текст', content: '<b>жирный</b>' })),
		track(showAlert({ title: 'Разметка', content: <b>жирный</b> }))
	];

	await expect.element(dialog()).toHaveAccessibleDescription('<b>жирный</b>');
	await userEvent.keyboard('{Enter}');
	await expect.element(dialog()).toHaveAccessibleDescription('жирный');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => results[1]?.()).toBeDefined();
});

test('showChoice возвращает value нажатой кнопки', async () => {
	await renderPage();

	const result = track(showChoice({
		title: 'Что создать?',
		choices: [{ value: 'act', text: 'Акт' }, { value: 'bill', text: 'Счёт' }]
	}));

	await expect.element(buttonOf('Акт')).toHaveFocus();
	await buttonOf('Счёт').click();
	await expect.poll(result).toEqual(['ответ', 'bill']);
});

test('тексты кнопок берутся из словаря внешнего KitProvider, свои важнее', async () => {
	await render(
		<KitProvider locale='en' messages={{ yes: { en: 'Sure' } }}>
			<KitProvider locale='ru'>Страница</KitProvider>
		</KitProvider>
	);

	const result = track(showConfirm({ title: 'Delete?', cancelText: 'Keep' }));

	await expect.element(buttonOf('Sure')).toBeVisible();
	expect(dialog().elements()).toHaveLength(1);
	await buttonOf('Keep').click();
	await expect.poll(result).toEqual(['ответ', false]);
});

test('окно спрашивает перед закрытием: вопрос сверху, после отказа фокус в окне', async () => {
	function Page() {
		const [isOpen, setIsOpen] = useState(true);

		const close = async () => {
			if (await showConfirm({ title: 'Закрыть без сохранения?' })) {
				setIsOpen(false);
			}
		};

		return isOpen && <Window.Root title='Рейс' onClose={() => void close()}><input autoFocus/></Window.Root>;
	}

	await render(<StrictMode><KitProvider><Page/></KitProvider></StrictMode>);
	await userEvent.keyboard('{Escape}');
	await expect.element(dialog()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => dialog().query()).toBeNull();
	await expect.element(page.getByRole('textbox')).toHaveFocus();

	await userEvent.keyboard('{Escape}');
	await expect.element(dialog()).toBeVisible();
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => page.getByRole('dialog').query()).toBeNull();
});
