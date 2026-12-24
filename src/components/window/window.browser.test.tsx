import '#styles/tokens.css';

import { type ReactNode, StrictMode, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { DropDownButton } from '#components/drop-down-button';
import { Field } from '#components/field';
import { Input } from '#components/input';
import { Menu } from '#components/menu';
import { PhoneInput } from '#components/phone-input';
import { applyTheme } from '#storybook/themes';

import { Window, type WindowRootProps } from './index';

const windowOf = (name: string) => page.getByRole('dialog', { name, exact: true });
const getRect = (name = 'Рейс') => windowOf(name).element().getBoundingClientRect();
const buttonOf = (name: string) => page.getByRole('button', { name, exact: true });

const getCenter = () => {
	const { left, top, width, height } = getRect();

	return [left + width / 2, top + height / 2];
};

const example = (props?: Partial<WindowRootProps>) => (
	<Window.Root title='Рейс' width={400} onClose={vi.fn()} {...props}>
		{props?.children ?? <Window.Content>Текст</Window.Content>}
	</Window.Root>
);

/** Кнопка, которая открывает окно, и само окно. */
function Opener({ name = 'Открыть', children }: { name?: string; children: (close: () => void) => ReactNode }) {
	const [isOpen, setIsOpen] = useState(false);

	return (
		<>
			<button
				type='button'
				onClick={() => {
					setIsOpen(true);
				}}
			>
				{name}
			</button>
			{isOpen && children(() => {
				setIsOpen(false);
			})}
		</>
	);
}

beforeEach(async () => {
	applyTheme('classic');
	await page.viewport(1000, 700);
});

test('WN-4: стоит по центру и остаётся там, когда содержимое подгрузилось', async () => {
	const screen = await render(example());

	expect(getCenter()).toEqual([500, 350]);
	expect(getRect().width).toBe(400);

	await screen.rerender(example({ children: <Window.Content><div style={{ height: 300 }}/></Window.Content> }));
	expect(getRect().height).toBeGreaterThan(300);
	expect(getCenter()).toEqual([500, 350]);
});

test('WN-1: окно на месте, даже если страница прокручена', async () => {
	await render(<div style={{ height: 5000 }}>{example()}</div>);
	window.scrollTo(0, 1000);

	expect(getCenter()).toEqual([document.documentElement.clientWidth / 2, 350]);
	window.scrollTo(0, 0);
});

test.each([false, true])('WN-2: длинное содержимое прокручивается, шапка и кнопки на месте, modal: %s', async (modal) => {
	await render(example({
		modal,
		children: (
			<form>
				<Window.Content data-testid='content'><div style={{ height: 5000 }}>Строки</div></Window.Content>
				<Window.Actions><Button>Отмена</Button><Button>Сохранить</Button></Window.Actions>
			</form>
		)
	}));

	const { top, bottom, right } = getRect();
	const save = buttonOf('Сохранить').element().getBoundingClientRect();

	expect([top, bottom]).toEqual([0, 700]);
	// отступ 12px и рамка
	expect([bottom - save.bottom, right - save.right]).toEqual([13, 13]);
	expect(buttonOf('Закрыть').element().getBoundingClientRect().top).toBeGreaterThan(0);
	expect(page.getByTestId('content').element().scrollHeight).toBeGreaterThan(5000);
});

test('WN-3: широкое окно не выходит за узкий экран', async () => {
	await page.viewport(320, 500);
	await render(example({ width: 900, height: 900 }));

	const { left, width, top, height } = getRect();

	expect([left, width, top, height]).toEqual([0, 320, 0, 500]);
});

test('высота считается вместе с шапкой, содержимое занимает остаток', async () => {
	await render(example({ height: 300, children: <Window.Content data-testid='content'>Текст</Window.Content> }));

	expect(getRect().height).toBe(300);
	expect(page.getByTestId('content').element().getBoundingClientRect().bottom).toBe(getRect().bottom - 1);
});

test('WN-16: без title шапки нет, имя из aria-label, Esc зовёт onClose', async () => {
	const onClose = vi.fn();

	await render(example({
		title: undefined,
		'aria-label': 'Подробности',
		onClose,
		children: <Window.Content data-testid='content'>Текст</Window.Content>
	}));

	expect(page.getByTestId('content').element().getBoundingClientRect().top).toBe(getRect('Подробности').top + 1);
	await expect.element(buttonOf('Закрыть')).not.toBeInTheDocument();

	await userEvent.keyboard('{Escape}');
	expect(onClose.mock.calls).toEqual([['escape']]);
});

test('WN-8: крестик и Esc зовут onClose, само окно не закрывается', async () => {
	const onClose = vi.fn();

	await render(example({ onClose, modal: true }));
	await buttonOf('Закрыть').click();
	await userEvent.keyboard('{Escape}');
	await userEvent.keyboard('{Escape}');

	expect(onClose.mock.calls).toEqual([['button'], ['escape'], ['escape']]);
	await expect.element(windowOf('Рейс')).toBeVisible();
});

test('WN-8: клик мимо окно не закрывает', async () => {
	const onClose = vi.fn();

	await render(example({ onClose, modal: true }));
	await userEvent.click(windowOf('Рейс'), { position: { x: -50, y: -50 }, force: true });

	expect(onClose).not.toHaveBeenCalled();
	await expect.element(windowOf('Рейс')).toBeVisible();
});

test('WN-8: «Назад» на Android спрашивает страницу, отмена выбора файла нет', async () => {
	const onClose = vi.fn();

	await render(example({ onClose, children: <input type='file' aria-label='Файл'/> }));

	expect(windowOf('Рейс').element().dispatchEvent(new Event('cancel', { cancelable: true }))).toBe(false);
	expect(onClose.mock.calls).toEqual([['escape']]);

	page.getByLabelText('Файл').element().dispatchEvent(new Event('cancel', { bubbles: true }));
	expect(onClose).toHaveBeenCalledOnce();
});

test.each([
	['формы', <form key='form' method='dialog'><button type='submit'>Готово</button></form>],
	['кнопки', <form key='form'><button type='submit' formMethod='dialog'>Готово</button></form>]
])('WN-8: method="dialog" у %s окно не закрывает', async (_, children) => {
	await render(example({ children }));
	await buttonOf('Готово').click();

	await expect.element(windowOf('Рейс')).toBeVisible();
});

test('WN-9: Esc закрывает сначала меню, потом окно', async () => {
	const onClose = vi.fn();

	await render(example({
		onClose,
		modal: true,
		children: <DropDownButton items={<Menu.Item>Акт</Menu.Item>}>Создать</DropDownButton>
	}));
	await buttonOf('Создать').click();
	await userEvent.keyboard('{Escape}');
	expect(page.getByRole('menu').query()).toBeNull();
	expect(onClose).not.toHaveBeenCalled();

	await userEvent.keyboard('{Escape}');
	expect(onClose).toHaveBeenCalledOnce();
});

test('WN-9: из обычных окон Esc закрывает то, где фокус, а не верхнее', async () => {
	const [onFirst, onSecond] = [vi.fn(), vi.fn()];

	await render(
		<>
			<input aria-label='Поле страницы'/>
			{example({ title: 'Первое', onClose: onFirst, children: <input aria-label='Поле окна'/> })}
			{example({ title: 'Второе', onClose: onSecond })}
		</>
	);
	(page.getByLabelText('Поле окна').element() as HTMLElement).focus();
	await userEvent.keyboard('{Escape}');
	expect(onFirst).toHaveBeenCalledOnce();

	(page.getByLabelText('Поле страницы').element() as HTMLElement).focus();
	await userEvent.keyboard('{Escape}');
	expect(onFirst).toHaveBeenCalledOnce();
	expect(onSecond).not.toHaveBeenCalled();
});

test.each([false, true])('WN-10: фокус на окне, потом там, где был, modal: %s', async (modal) => {
	await render(<StrictMode><Opener>{(onClose) => example({ onClose, modal })}</Opener></StrictMode>);
	await buttonOf('Открыть').click();
	expect(document.activeElement).toBe(windowOf('Рейс').element());

	await userEvent.keyboard('{Escape}');
	expect(windowOf('Рейс').query()).toBeNull();
	expect(document.activeElement).toBe(buttonOf('Открыть').element());
});

test.each([false, true])('WN-10: поле с autoFocus получает фокус, modal: %s', async (modal) => {
	await render(<StrictMode>{example({ modal, children: <Input autoFocus aria-label='Имя'/> })}</StrictMode>);

	expect(document.activeElement).toBe(page.getByLabelText('Имя').element());
});

test('WN-10: окно закрылось, а работали уже не в нём: фокус на месте', async () => {
	const screen = await render(<><input aria-label='Поле'/>{example()}</>);

	(page.getByLabelText('Поле').element() as HTMLElement).focus();
	await screen.rerender(<input aria-label='Поле'/>);

	expect(document.activeElement).toBe(page.getByLabelText('Поле').element());
});

test('WN-11: клик и фокус поднимают окно, обычное окно стоит на слое темы', async () => {
	await render(
		<>
			{example({ title: 'Первое', children: <input aria-label='Поле первого'/> })}
			{example({ title: 'Второе', width: 300, children: <input aria-label='Поле второго'/> })}
		</>
	);

	const getLayers = () => ['Первое', 'Второе'].map((name) => Number(getComputedStyle(windowOf(name).element()).zIndex));

	expect(getLayers()).toEqual([11910, 11911]);

	await userEvent.click(windowOf('Первое'), { position: { x: 10, y: 10 } });
	expect(getLayers()).toEqual([11911, 11910]);

	(page.getByLabelText('Поле второго').element() as HTMLElement).focus();
	expect(getLayers()).toEqual([11910, 11911]);
});

test('WN-11: окно, открытое из окна, остаётся сверху, когда в нём работают', async () => {
	await render(example({
		title: 'Первое',
		children: <Opener>{(onClose) => example({ title: 'Второе', width: 300, onClose })}</Opener>
	}));
	await buttonOf('Открыть').click();
	await userEvent.click(windowOf('Второе'), { position: { x: 10, y: 10 } });

	expect(getComputedStyle(windowOf('Второе').element()).zIndex).toBe('11911');
});

test('WN-12: страница под модальным окном затемнена и недоступна', async () => {
	await render(<><button type='button'>Снаружи</button>{example({ modal: true })}</>);

	const button = page.getByText('Снаружи').element() as HTMLElement;
	const { left, top } = button.getBoundingClientRect();

	button.focus();
	expect(document.activeElement).not.toBe(button);
	expect(document.elementFromPoint(left + 5, top + 5)).toBe(windowOf('Рейс').element());
	expect(getComputedStyle(windowOf('Рейс').element(), '::backdrop').backgroundColor).toBe('rgba(33, 37, 41, 0.5)');
});

test('WN-12: под обычным окном страница работает', async () => {
	const onClick = vi.fn();

	await render(<><button type='button' onClick={onClick}>Снаружи</button>{example()}</>);
	await buttonOf('Снаружи').click();

	expect(onClick).toHaveBeenCalledOnce();
});

test('WN-13: окно поверх модального модальное, затемнение одно', async () => {
	const Content = () => (
		<Opener>{(onClose) => example({ title: 'Второе', width: 200, onClose })}</Opener>
	);

	await render(example({ title: 'Первое', modal: true, children: <Content/> }));

	const first = windowOf('Первое').element();
	const getBackdrop = (element: Element) => getComputedStyle(element, '::backdrop').backgroundColor;

	await buttonOf('Открыть').click();

	const second = windowOf('Второе').element();

	expect(second.matches(':modal')).toBe(true);
	expect([getBackdrop(first), getBackdrop(second)]).toEqual(['rgba(0, 0, 0, 0)', 'rgba(33, 37, 41, 0.5)']);
	expect(document.activeElement).toBe(second);

	await userEvent.keyboard('{Escape}');
	expect(getBackdrop(first)).toBe('rgba(33, 37, 41, 0.5)');
	expect(document.activeElement).toBe(buttonOf('Открыть').element());
});

test('WN-12: modal, сменившийся при открытом окне, ничего не меняет: ввод не прерывается', async () => {
	const content = <Input aria-label='Имя'/>;
	const screen = await render(example({ children: content }));

	(page.getByLabelText('Имя').element() as HTMLElement).focus();
	await screen.rerender(example({ modal: true, children: content }));

	expect(document.activeElement).toBe(page.getByLabelText('Имя').element());
	expect(windowOf('Рейс').element().matches(':modal')).toBe(false);
});

test('WN-14: отправка формы и клик из окна не доходят до того, откуда его открыли', async () => {
	const [onOuter, onInner, onRowClick] = [vi.fn(), vi.fn((event: { preventDefault: () => void }) => {
		event.preventDefault();
	}), vi.fn()];

	await render(
		<form onSubmit={onOuter} onClick={onRowClick}>
			{example({ children: <form onSubmit={onInner}><button type='submit'>Сохранить</button></form> })}
		</form>
	);
	await buttonOf('Сохранить').click();

	expect(onInner).toHaveBeenCalledOnce();
	expect(onOuter).not.toHaveBeenCalled();
	expect(onRowClick).not.toHaveBeenCalled();
});

test('WN-15: окно закрывает открытое меню и после себя возвращает фокус на его кнопку', async () => {
	const menu = <DropDownButton items={<Menu.Item>Акт</Menu.Item>}>Создать</DropDownButton>;
	const screen = await render(menu);

	await buttonOf('Создать').click();
	await screen.rerender(<>{menu}{example()}</>);
	expect(page.getByRole('menu').query()).toBeNull();

	await screen.rerender(menu);
	expect(document.activeElement).toBe(buttonOf('Создать').element());
});

test('WN-15: список стран тоже закрывается, фокус вернётся на его кнопку', async () => {
	const phone = <PhoneInput aria-label='Телефон' defaultValue='+79123456789'/>;
	const screen = await render(phone);

	await expect.element(page.getByRole('textbox')).toHaveValue('+7 912 345-67-89');

	const button = page.getByRole('button').element();

	await page.getByRole('button').click();
	await expect.element(page.getByRole('listbox')).toBeVisible();
	await screen.rerender(<>{phone}{example()}</>);
	expect(page.getByRole('listbox').query()).toBeNull();

	await screen.rerender(phone);
	expect(document.activeElement).toBe(button);
});

test('ошибка и подпись поля, из которого открыли окно, к полям внутри не относятся', async () => {
	await render(
		<Field.Root error='Не заполнено'>
			<Field.Label>Рейс</Field.Label>
			{example({ children: <Input aria-label='Имя'/> })}
		</Field.Root>
	);

	await expect.element(page.getByLabelText('Имя')).not.toHaveAttribute('aria-invalid', 'true');
});

test('вид как у окна в работающей системе', async () => {
	await render(example({
		children: (
			<>
				<Window.Content data-testid='content'>Текст</Window.Content>
				<Window.Actions data-testid='actions'><Button>Сохранить</Button></Window.Actions>
			</>
		)
	}));

	const read = (element: Element, ...names: string[]) =>
		names.map((name) => getComputedStyle(element).getPropertyValue(name));

	const title = page.getByText('Рейс').element();
	const close = buttonOf('Закрыть').element();

	expect(read(windowOf('Рейс').element(), 'border', 'border-radius', 'background-color', 'color', 'font-size'))
		.toEqual(['1px solid rgb(163, 208, 228)', '4px', 'rgb(255, 255, 255)', 'rgb(0, 63, 89)', '12px']);
	expect(read(title.parentElement ?? title, 'background-color', 'padding')).toEqual(['rgb(217, 236, 245)', '12px']);
	expect(read(title, 'font-size')).toEqual(['15px']);
	expect(read(close, 'opacity', 'width', 'height')).toEqual(['0.5', '20px', '20px']);
	expect(read(page.getByTestId('content').element(), 'padding')).toEqual(['12px']);
	expect(read(page.getByTestId('actions').element(), 'padding', 'column-gap'))
		.toEqual(['6px 12px 12px', '6px']);
});

/** Тянет мышью от одной точки экрана до другой. */
const drag = async (from: [number, number], to: [number, number]) => {
	await userEvent.dragAndDrop(document.documentElement, document.documentElement, {
		sourcePosition: { x: from[0], y: from[1] },
		targetPosition: { x: to[0], y: to[1] },
		force: true,
		steps: 5
	});
};

const getBox = () => {
	const { x, y, width, height } = getRect();

	return [x, y, width, height];
};

// 400×300 по центру 1000×700: от 300, 200 до 700, 500
const movable = (props?: Partial<WindowRootProps>) => example({ height: 300, ...props });

test('WN-5: двигается за шапку, но не за содержимое', async () => {
	await render(movable());
	await drag([350, 220], [450, 320]);
	expect(getBox()).toEqual([400, 300, 400, 300]);

	await drag([450, 450], [500, 500]);
	expect(getBox()).toEqual([400, 300, 400, 300]);
});

test('WN-5: шапка остаётся на экране, за какой бы край ни тянули', async () => {
	await render(movable());
	await drag([660, 220], [5, 5]);
	expect(getBox().slice(0, 2)).toEqual([-280, 0]);

	await drag([20, 20], [995, 695]);
	expect(getBox().slice(0, 2)).toEqual([695, 652]);
});

test('WN-5: экран стал меньше, окно вернулось на него', async () => {
	await render(movable());
	await drag([350, 220], [900, 600]);
	await page.viewport(500, 400);

	await expect.poll(() => getBox().slice(0, 2)).toEqual([380, 352]);
});

test('WN-5: передвинутое окно растёт вместе с содержимым', async () => {
	const tall = (height: number) => example({ children: <Window.Content><div style={{ height }}/></Window.Content> });
	const screen = await render(tall(50));

	await drag([350, getRect().top + 10], [250, 60]);

	const [x, y] = getBox();

	await screen.rerender(tall(250));
	expect(getBox().slice(0, 2)).toEqual([x, y]);
	expect(getRect().height).toBeGreaterThan(250);
});

test.each([
	['правый край', [698, 350], [750, 350], [300, 200, 452, 300]],
	['левый верхний угол', [302, 202], [252, 152], [250, 150, 450, 350]],
	['правый нижний угол', [698, 498], [10, 10], [300, 200, 120, 97]]
] as const)('WN-6: %s меняет размер', async (_, from, to, expected) => {
	await render(movable());
	await drag([...from], [...to]);

	expect(getBox()).toEqual(expected);
});

test('WN-5: окно, сжатое за видимый край, не прячется целиком', async () => {
	await render(movable());
	await drag([350, 220], [5, 220]);
	await drag([60, 210], [5, 210]);

	const right = getRect().right;

	await drag([right - 2, 350], [2, 350]);
	expect(getRect().right).toBeGreaterThanOrEqual(120);
});

test.each([
	['снизу', [500, 498], [500, 10]],
	['сверху', [500, 202], [500, 690]],
	['за угол, кнопки встают в два ряда', [698, 498], [10, 10]]
] as const)('WN-6: окно сжали %s: видны шапка, кнопки и часть содержимого, прокручивается только оно', async (_, from, to) => {
	await render(movable({
		children: (
			<>
				<Window.Content data-testid='content'><div style={{ height: 900 }}>Текст</div></Window.Content>
				<Window.Actions><Button>Отмена</Button><Button>Сохранить</Button></Window.Actions>
			</>
		)
	}));

	const { bottom: startBottom } = getRect();

	await drag([...from], [...to]);

	const dialog = windowOf('Рейс').element();
	const { top, bottom, height } = getRect();

	expect(height).toBeLessThan(300);
	expect([dialog.scrollHeight, dialog.scrollWidth]).toEqual([dialog.clientHeight, dialog.clientWidth]);
	// у шапки высота дробная
	expect(Math.abs(page.getByTestId('content').element().clientHeight - 48)).toBeLessThanOrEqual(1);

	for (const name of ['Закрыть', 'Отмена', 'Сохранить']) {
		const button = buttonOf(name).element().getBoundingClientRect();

		expect(button.top).toBeGreaterThan(top);
		expect(button.bottom).toBeLessThan(bottom);
	}

	// тянули верх, низ на месте
	if (from[1] === 202) {
		expect(bottom).toBe(startBottom);
	}
});

test.each([
	['рывком до самого узкого, кнопки в два ряда', () => 120, true],
	['кнопки помещаются впритык, ряд один', (row: number) => row, false]
])('WN-6: высота подходит новой ширине: %s', async (_, getWidth, isWrapped) => {
	await render(movable({
		children: (
			<>
				<Window.Content>Текст</Window.Content>
				<Window.Actions><Button>Отмена</Button><Button>Сохранить</Button></Window.Actions>
			</>
		)
	}));

	const dialog = windowOf('Рейс').element();
	const corner = dialog.querySelector('[data-edge="se"]');
	const rectOf = (name: string) => buttonOf(name).element().getBoundingClientRect();
	// отступы кнопок и рамка
	const row = Math.ceil(rectOf('Сохранить').right - rectOf('Отмена').left) + 26;
	const fire = (type: string, clientX: number, clientY: number) => {
		corner?.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX, clientY }));
	};

	vi.spyOn(Element.prototype, 'setPointerCapture').mockReturnValue();
	fire('pointerdown', 700, 500);
	fire('pointermove', 300 + getWidth(row), 0);

	await expect.poll(() => getRect().width).toBe(getWidth(row));
	expect(rectOf('Сохранить').top > rectOf('Отмена').top).toBe(isWrapped);
	expect(dialog.scrollHeight).toBe(dialog.clientHeight);
	// лишней высоты тоже нет
	expect(getRect().bottom - rectOf('Сохранить').bottom).toBeLessThanOrEqual(14);
	expect(getRect().height).toBeLessThan(isWrapped ? 190 : 150);
});

test('WN-6: окно меняет размер, прокрутка содержимого на месте', async () => {
	await render(movable({
		children: <Window.Content data-testid='content'><div style={{ height: 900 }}>Текст</div></Window.Content>
	}));

	const content = page.getByTestId('content').element();

	content.scrollTop = 200;
	await drag([500, 498], [500, 448]);
	expect([content.scrollTop, getBox()[3]]).toEqual([200, 250]);
});

test('WN-6: без resizable размер не меняется, двигать можно', async () => {
	await render(movable({ resizable: false }));
	await drag([698, 350], [750, 350]);
	expect(getBox()).toEqual([300, 200, 400, 300]);

	await drag([350, 220], [360, 230]);
	expect(getBox()).toEqual([310, 210, 400, 300]);
});

test('WN-6: пока окно тянут, <iframe> внутри мышь не получает', async () => {
	await render(movable({ children: <iframe title='Отчёт'/> }));

	const iframe = page.getByTitle('Отчёт').element();
	const seen = new Set<string>();

	windowOf('Рейс').element().addEventListener('pointermove', () => {
		seen.add(getComputedStyle(iframe).pointerEvents);
	});
	await drag([350, 220], [450, 320]);

	expect([...seen]).toContain('none');
	expect(getComputedStyle(iframe).pointerEvents).toBe('auto');
});

test('WN-7: кнопка разворачивает, повторно возвращает место и размер', async () => {
	await render(movable({ maximizable: true }));
	await drag([350, 220], [450, 320]);
	await buttonOf('Развернуть').click();
	expect(getBox()).toEqual([0, 0, 1000, 700]);

	await page.viewport(900, 600);
	expect(getBox()).toEqual([0, 0, 900, 600]);

	// развёрнутое не двигается и не тянется
	await drag([50, 20], [150, 120]);
	await drag([898, 300], [800, 300]);
	expect(getBox()).toEqual([0, 0, 900, 600]);

	await buttonOf('Вернуть размер').click();
	expect(getBox()).toEqual([400, 300, 400, 300]);
});

test.each([
	['развёрнутое', {}, true],
	['шире и выше экрана', { width: 3000, height: 3000 }, false]
])('WN-7: у страницы видны полосы прокрутки, окно %s не заходит под них', async (_, props, isMaximized) => {
	await render(
		<>
			{/* без этого Chromium в тестах полосы прячет */}
			<style>{'::-webkit-scrollbar { width: 20px; height: 20px; }'}</style>
			<div style={{ width: 2000, height: 2000 }}/>
			<Window.Root title='Рейс' maximizable onClose={vi.fn()} {...props}>
				<Window.Content>Текст</Window.Content>
			</Window.Root>
		</>
	);

	const { clientWidth, clientHeight } = document.documentElement;

	expect([clientWidth, clientHeight]).toEqual([980, 680]);

	if (isMaximized) {
		await buttonOf('Развернуть').click();
	}

	expect(getBox()).toEqual([0, 0, 980, 680]);
});

test('WN-7: двойной клик по шапке делает то же, по кнопке и без resizable нет', async () => {
	const screen = await render(movable());

	await page.getByText('Рейс').dblClick();
	expect(getBox()).toEqual([0, 0, 1000, 700]);
	await page.getByText('Рейс').dblClick();
	expect(getBox()).toEqual([300, 200, 400, 300]);

	await buttonOf('Закрыть').dblClick();
	expect(getBox()).toEqual([300, 200, 400, 300]);

	await screen.rerender(movable({ resizable: false }));
	await page.getByText('Рейс').dblClick();
	expect(getBox()).toEqual([300, 200, 400, 300]);
});

test('кнопки «Развернуть» нет, пока её не попросили', async () => {
	await render(movable());

	expect(buttonOf('Развернуть').query()).toBeNull();
});
