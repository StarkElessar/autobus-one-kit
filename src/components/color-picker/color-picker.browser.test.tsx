import '#styles/tokens.css';

import { type ComponentProps, StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import { ColorPicker, ColorSwatch } from './index';

type Props = Partial<ComponentProps<typeof ColorPicker>>;

const onValueChange = vi.fn();
const onOpenChange = vi.fn();
const onSubmit = vi.fn();

const field = () => page.getByRole('button', { name: 'Цвет', exact: true });
const saturation = () => page.getByRole('slider', { name: 'Насыщенность и яркость', exact: true });
const hue = () => page.getByRole('slider', { name: 'Оттенок', exact: true });
const palette = () => page.getByRole('listbox');
const tiles = () => page.getByRole('option');
const option = (name: string) => page.getByRole('option', { name, exact: true });
const hexInput = () => page.getByRole('textbox', { name: 'HEX', exact: true });
const format = () => page.getByRole('button', { name: 'Формат', exact: true });
const apply = () => page.getByRole('button', { name: 'Применить', exact: true });
const cancel = () => page.getByRole('button', { name: 'Отмена', exact: true });
const clear = () => page.getByRole('button', { name: 'Очистить цвет', exact: true });
const previous = () => page.getByRole('button', { name: 'Прежний цвет', exact: true });
const gradientTab = () => page.getByRole('button', { name: 'Градиент', exact: true });
const paletteTab = () => page.getByRole('button', { name: 'Палитра', exact: true });
const next = () => page.getByLabelText('Дальше', { exact: true });
const press = (keys: string) => userEvent.keyboard(keys);
const hexValue = () => (hexInput().element() as HTMLInputElement).value;

const example = (props: Props = {}) => (
	<StrictMode>
		<form
			style={{ inlineSize: 240 }}
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			<ColorPicker aria-label='Цвет' onValueChange={onValueChange} onOpenChange={onOpenChange} {...props}/>
			<input aria-label='Дальше' style={{ marginBlockStart: 400 }}/>
			<button type='submit'>Сохранить</button>
		</form>
	</StrictMode>
);

const panel = () => {
	const root = saturation().element().closest('[popover]');

	if (!(root instanceof HTMLElement)) {
		throw new Error('Панель не найдена');
	}

	return root;
};

const focusables = () => {
	const elements = Array.from(panel().querySelectorAll<HTMLElement>('button, input, [tabindex]'));

	return elements.filter((element) => !element.hasAttribute('disabled') && element.tabIndex >= 0);
};

const colorOf = (element: Element, includeSelf = true) => {
	const descendants = Array.from(element.querySelectorAll<HTMLElement>('*'));
	const elements = includeSelf ? [...descendants, element] : descendants;

	for (const item of elements) {
		const background = getComputedStyle(item).backgroundColor;

		if (background !== 'rgba(0, 0, 0, 0)' && background !== 'transparent') {
			return background;
		}
	}

	return '';
};

const newColor = () => {
	const labelled = document.querySelector<HTMLElement>('[aria-label="Новый цвет"], [title="Новый цвет"]');

	if (labelled) {
		return labelled;
	}

	const found = Array.from(document.querySelectorAll<HTMLElement>('*')).find(
		(element) => element.children.length === 0 && element.textContent.trim() === 'Новый цвет'
	);

	if (!found) {
		throw new Error('Образец нового цвета не найден');
	}

	return found;
};

const previewColor = () => colorOf(newColor());
// первым в кнопке идёт образец, за ним стрелка со своим фоном
const sampleColor = () => {
	const sample = field().element().firstElementChild;

	if (!sample) {
		throw new Error('Образец не найден');
	}

	return colorOf(sample, false);
};
const isInvalid = (element: Element) =>
	element.getAttribute('aria-invalid') === 'true' || element.closest('[data-invalid]') !== null;

const paletteColors = Array.from({ length: 20 }, (_, index) => `#0000${index.toString(16).padStart(2, '0')}`);

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await page.viewport(1000, 800);
});

test('CP-1: клик открывает панель, Esc закрывает и оставляет фокус в поле', async () => {
	await render(example());

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await press('{Escape}');
	await expect.element(saturation()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test('CP-1: Alt+↓ и Enter открывают панель, Alt+↑ закрывает без изменений', async () => {
	await render(example());

	await userEvent.tab();
	await expect.element(field()).toHaveFocus();
	await press('{Alt>}{ArrowDown}{/Alt}');
	await expect.element(saturation()).toBeVisible();
	await press('{Alt>}{ArrowUp}{/Alt}');
	await expect.element(saturation()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();

	await press('{Enter}');
	await expect.element(saturation()).toBeVisible();
	expect(onSubmit).not.toHaveBeenCalled();
	await press('{Escape}');
	await expect.element(saturation()).not.toBeInTheDocument();
	await expect.element(field()).toHaveFocus();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-1: класс и стиль уходят на рамку, остальное на кнопку', async () => {
	await render(example({ className: 'own', style: { inlineSize: 111 }, 'data-testid': 'color' } as Props));

	const button = page.getByTestId('color').element();

	expect(button.tagName).toBe('BUTTON');
	expect(button.parentElement).toHaveClass('own');
	expect(button.parentElement?.getBoundingClientRect().width).toBe(111);
});

test.each([
	['BFE2ED', '#bfe2ed'],
	['#abc', '#aabbcc'],
	['#ABCDEF', '#abcdef']
])('CP-2: «%s» показывается и отдаётся как %s', async (input, expected) => {
	await render(example({ value: input }));

	const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(expected.slice(start, start + 2), 16));

	expect(sampleColor()).toBe(`rgb(${String(r)}, ${String(g)}, ${String(b)})`);
	await field().click();
	await expect.element(hexInput()).toHaveValue(expected);
	await paletteTab().click();
	await option('#ed1c24').click();
	await apply().click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#ed1c24');
});

test('CP-2: введённый в hex верхний регистр отдаётся строчными буквами', async () => {
	await render(example({ defaultValue: '#1e88e5' }));

	await field().click();
	await hexInput().fill('#ABCDEF');
	await press('{Enter}');
	await apply().click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#abcdef');
});

test('CP-2: неверная строка в value показывает пустой образец', async () => {
	await render(example({ value: 'red' }));

	expect(field().element().textContent.trim()).toBe('');
	expect(sampleColor()).toBe('');
	await field().click();
	await expect.element(hexInput()).toHaveValue('');
});

test('CP-3: пустое значение оставляет образец без цвета', async () => {
	await render(example({ value: null }));

	expect(sampleColor()).toBe('');
	expect(field().element().textContent.trim()).toBe('');
});

test('CP-4: по умолчанию открыт градиент, переключатель меняет виды', async () => {
	await render(example());

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await expect.element(palette()).not.toBeInTheDocument();
	await expect.element(gradientTab()).toBeVisible();
	await expect.element(paletteTab()).toBeVisible();

	await paletteTab().click();
	await expect.element(palette()).toBeVisible();
	await expect.element(saturation()).not.toBeInTheDocument();

	await gradientTab().click();
	await expect.element(saturation()).toBeVisible();
	await expect.element(palette()).not.toBeInTheDocument();
});

test('CP-4: views оставляет только указанный вид', async () => {
	const screen = await render(example({ views: ['palette'] }));

	await field().click();
	await expect.element(palette()).toBeVisible();
	await expect.element(saturation()).not.toBeInTheDocument();
	await press('{Escape}');

	await screen.rerender(example({ views: ['gradient'] }));
	await field().click();
	await expect.element(saturation()).toBeVisible();
	await expect.element(palette()).not.toBeInTheDocument();
});

test('CP-5: в градиенте квадрат, полоса оттенка и поле с переключателем HEX и RGB', async () => {
	await render(example({ defaultValue: '#336699' }));

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await expect.element(hue()).toBeVisible();
	await expect.element(hexInput()).toHaveValue('#336699');
	await expect.element(format()).toHaveTextContent('HEX');

	await format().click();
	await expect.element(format()).toHaveTextContent('RGB');
	await expect.element(page.getByLabelText('R', { exact: true })).toBeVisible();
	await expect.element(page.getByLabelText('G', { exact: true })).toBeVisible();
	await expect.element(page.getByLabelText('B', { exact: true })).toBeVisible();

	await format().click();
	await expect.element(format()).toHaveTextContent('HEX');
	await expect.element(hexInput()).toHaveValue('#336699');
});

test('CP-5: квадрат насыщенности рисует белый и чёрный края без токенов темы', async () => {
	await render(example({ defaultValue: '#336699' }));

	await field().click();
	await expect.element(saturation()).toBeVisible();
	const gradient = saturation().element().previousElementSibling;

	if (!gradient) {
		throw new Error('Градиент квадрата не найден');
	}

	const background = getComputedStyle(gradient).backgroundImage;

	expect(background).toContain('rgb(0, 0, 0)');
	expect(background).toContain('rgb(255, 255, 255)');
});

test('CP-6: по умолчанию в палитре 20 цветов, первый #000000, четвёртый #ed1c24', async () => {
	await render(example());

	await field().click();
	await paletteTab().click();
	await expect.element(palette()).toBeVisible();
	expect(tiles().elements()).toHaveLength(20);
	await expect.element(option('#000000')).toBeInTheDocument();
	await expect.element(option('#ed1c24')).toBeInTheDocument();
});

test('CP-6: палитра принимает строки и подписи, подпись показывается в подсказке', async () => {
	await render(example({
		views: ['palette'],
		palette: ['#112233', { value: '#445566', label: 'Туман' }]
	}));

	await field().click();
	await expect.element(option('#112233')).toBeInTheDocument();
	await expect.element(option('Туман')).toBeInTheDocument();
	await expect.element(option('Туман')).toHaveAttribute('title', 'Туман');
});

test('CP-7: клик по прежнему цвету возвращает его', async () => {
	await render(example({
		views: ['palette'],
		palette: ['#123456', '#ed1c24'],
		defaultValue: '#123456'
	}));

	await field().click();
	await expect.element(previous()).toBeVisible();
	await expect.element(option('#123456')).toHaveAttribute('aria-selected', 'true');

	await option('#ed1c24').click();
	await expect.element(option('#ed1c24')).toHaveAttribute('aria-selected', 'true');
	expect(previewColor()).toBe('rgb(237, 28, 36)');

	await previous().click();
	await expect.element(option('#123456')).toHaveAttribute('aria-selected', 'true');
	await expect.element(option('#ed1c24')).toHaveAttribute('aria-selected', 'false');
	expect(previewColor()).toBe('rgb(18, 52, 86)');
});

test('CP-8: с кнопками выбор плитки меняет только новый цвет, «Применить» отдаёт его', async () => {
	await render(example({ defaultValue: '#000000' }));

	await field().click();
	await paletteTab().click();
	await option('#ed1c24').click();
	expect(onValueChange).not.toHaveBeenCalled();
	expect(previewColor()).toBe('rgb(237, 28, 36)');

	await apply().click();
	await expect.element(palette()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#ed1c24');
});

test('CP-8: с кнопками «Отмена», Esc и клик мимо закрывают без изменений', async () => {
	await render(example({ defaultValue: '#000000' }));

	await field().click();
	await paletteTab().click();
	await option('#ed1c24').click();
	expect(onValueChange).not.toHaveBeenCalled();
	await cancel().click();
	await expect.element(palette()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();

	await field().click();
	await paletteTab().click();
	await option('#ed1c24').click();
	await press('{Escape}');
	await expect.element(palette()).not.toBeInTheDocument();

	await field().click();
	await paletteTab().click();
	await option('#ed1c24').click();
	await next().click();
	await expect.element(palette()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-9: без кнопок клик по плитке палитры отдаёт цвет и закрывает панель', async () => {
	await render(example({ buttons: false, views: ['palette'], defaultValue: '#000000' }));

	await field().click();
	await expect.element(palette()).toBeVisible();
	await option('#ed1c24').click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#ed1c24');
	await expect.element(palette()).not.toBeInTheDocument();
});

test('CP-9: без кнопок стрелка в градиенте и клик мимо отдают новый цвет', async () => {
	await render(example({ buttons: false, defaultValue: '#804040' }));

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	await press('{ArrowLeft}');
	await expect.element(hexInput()).not.toHaveValue('#804040');
	const changed = hexValue();

	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(changed);
});

test('CP-9: без кнопок Esc закрывает панель без изменений', async () => {
	await render(example({ buttons: false, defaultValue: '#804040' }));

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	await press('{ArrowLeft}');
	await press('{Escape}');
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-9: без кнопок Enter в градиенте отдаёт цвет и закрывает панель', async () => {
	await render(example({ buttons: false, defaultValue: '#804040' }));

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	await press('{ArrowLeft}');
	await expect.element(hexInput()).not.toHaveValue('#804040');
	const changed = hexValue();

	await press('{Enter}');
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(changed);
});

test('CP-10: неверный текст в поле hex подсвечивается и не меняет цвет', async () => {
	await render(example({ defaultValue: '#1e88e5' }));

	await field().click();
	await expect.element(hexInput()).toHaveValue('#1e88e5');
	await hexInput().fill('#12zz34');
	await press('{Enter}');
	expect(isInvalid(hexInput().element())).toBe(true);
	expect(previewColor()).toBe('rgb(30, 136, 229)');
});

test('CP-10: верный текст в поле hex по Enter меняет цвет', async () => {
	await render(example({ defaultValue: '#1e88e5' }));

	await field().click();
	await hexInput().fill('#336699');
	await press('{Enter}');
	await expect.poll(previewColor).toBe('rgb(51, 102, 153)');
	expect(isInvalid(hexInput().element())).toBe(false);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-10: верный текст в поле hex применяется при уходе из поля', async () => {
	await render(example({ defaultValue: '#1e88e5' }));

	await field().click();
	await hexInput().fill('#336699');
	await userEvent.tab();
	await expect.poll(previewColor).toBe('rgb(51, 102, 153)');
});

test('CP-10: Enter в поле hex внутри формы не отправляет форму и меняет черновик', async () => {
	await render(example({ defaultValue: '#1e88e5' }));

	await field().click();
	await hexInput().fill('#336699');
	await press('{Enter}');
	expect(onSubmit).not.toHaveBeenCalled();
	await expect.poll(previewColor).toBe('rgb(51, 102, 153)');
});

test('CP-10: Enter в поле hex без кнопок отдаёт цвет и закрывает панель', async () => {
	await render(example({ buttons: false, defaultValue: '#1e88e5' }));

	await field().click();
	await hexInput().fill('#336699');
	await press('{Enter}');
	expect(onSubmit).not.toHaveBeenCalled();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#336699');
	await expect.element(saturation()).not.toBeInTheDocument();
});

test('CP-10: Enter в поле R внутри формы не отправляет форму и без кнопок отдаёт цвет', async () => {
	await render(example({ buttons: false, defaultValue: '#1e88e5' }));

	await field().click();
	await format().click();
	await page.getByLabelText('R', { exact: true }).fill('51');
	await press('{Enter}');
	expect(onSubmit).not.toHaveBeenCalled();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#3388e5');
	await expect.element(saturation()).not.toBeInTheDocument();
});

test('CP-10: клик мимо после ввода hex без Enter отдаёт набранное', async () => {
	await render(example({ buttons: false, defaultValue: '#1e88e5' }));

	await field().click();
	await hexInput().fill('#336699');
	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#336699');
});

test('CP-10: клик мимо после ввода R без Enter отдаёт набранное', async () => {
	await render(example({ buttons: false, defaultValue: '#1e88e5' }));

	await field().click();
	await format().click();
	await page.getByLabelText('R', { exact: true }).fill('51');
	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('#3388e5');
});

test('CP-10: число R вне 0…255 подсвечивается и не меняет цвет', async () => {
	await render(example({ defaultValue: '#336699' }));

	await field().click();
	await format().click();
	const r = page.getByLabelText('R', { exact: true });

	await r.fill('300');
	await userEvent.tab();
	expect(isInvalid(r.element())).toBe(true);
	await format().click();
	await expect.element(hexInput()).toHaveValue('#336699');
});

test('CP-10: пустое поле R подсвечивается и не меняет цвет', async () => {
	await render(example({ defaultValue: '#336699' }));

	await field().click();
	await format().click();
	const r = page.getByLabelText('R', { exact: true });

	await r.fill('');
	await userEvent.tab();
	expect(isInvalid(r.element())).toBe(true);
	await format().click();
	await expect.element(hexInput()).toHaveValue('#336699');
});

test('CP-10: Enter в поле R после возврата прежнего цвета отдаёт черновик', async () => {
	await render(example({ buttons: false, defaultValue: '#336699' }));

	await field().click();
	await format().click();
	const r = page.getByLabelText('R', { exact: true });

	await r.fill('80');
	await press('{Tab}');
	await expect.poll(previewColor).toBe('rgb(80, 102, 153)');
	await previous().click();
	await expect.poll(previewColor).toBe('rgb(51, 102, 153)');
	await r.click();
	await press('{Enter}');
	await expect.element(saturation()).not.toBeInTheDocument();
	// отменённый '#506699' не уходит, а прежний цвет и так значение поля
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-8: панель у нижнего края окна прокручивается до кнопки «Применить»', async () => {
	await page.viewport(800, 400);

	try {
		await render(
			<StrictMode>
				<div style={{ paddingBlockStart: 350 }}>
					<ColorPicker
						aria-label='Цвет'
						views={['palette']}
						paletteColumns={1}
						onValueChange={onValueChange}
					/>
				</div>
			</StrictMode>
		);

		await field().click();
		await expect.element(palette()).toBeVisible();

		const popup = document.querySelector<HTMLElement>('[popover]');

		if (!popup) {
			throw new Error('Панель не найдена');
		}

		expect(popup.scrollHeight).toBeGreaterThan(popup.clientHeight);
		expect(getComputedStyle(popup).overflowY).toBe('auto');

		const button = apply().element();

		button.scrollIntoView({ block: 'nearest' });
		await expect.element(apply()).toBeInViewport();
		expect(button.getBoundingClientRect().bottom).toBeLessThanOrEqual(popup.getBoundingClientRect().bottom);
	}
	finally {
		await page.viewport(1000, 800);
	}
});

test('CP-11: стрелки в квадрате двигают точку и меняют цвет', async () => {
	await render(example({ defaultValue: '#806040' }));

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	await expect.element(hexInput()).toHaveValue('#806040');

	for (const key of ['{ArrowRight}', '{ArrowLeft}', '{ArrowUp}', '{ArrowDown}']) {
		const before = hexValue();

		await press(key);
		await expect.poll(hexValue).not.toBe(before);
	}
});

test('CP-11: стрелка меняет оттенок на 1, Shift+стрелка на 10', async () => {
	await render(example({ defaultValue: '#ff0000' }));

	await field().click();
	(hue().element() as HTMLElement).focus();
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '0');

	await press('{ArrowRight}');
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '1');
	await press('{ArrowLeft}');
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '0');
	await press('{Shift>}{ArrowRight}{/Shift}');
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '10');
});

test('CP-11: стрелки в палитре ходят по плиткам, вниз на 10', async () => {
	await render(example({ views: ['palette'], palette: paletteColors, defaultValue: '#000000' }));

	await field().click();
	await expect.element(tiles().nth(0)).toHaveFocus();
	await press('{ArrowRight}');
	await expect.element(tiles().nth(1)).toHaveFocus();
	await press('{ArrowDown}');
	await expect.element(tiles().nth(11)).toHaveFocus();
	await press('{ArrowUp}');
	await expect.element(tiles().nth(1)).toHaveFocus();
	await press('{ArrowLeft}');
	await expect.element(tiles().nth(0)).toHaveFocus();
});

test('CP-11: Enter и пробел выбирают плитку палитры', async () => {
	await render(example({ views: ['palette'], palette: paletteColors, defaultValue: '#000000' }));

	await field().click();
	await press('{ArrowRight}{ArrowDown}');
	await expect.element(tiles().nth(11)).toHaveFocus();

	await press('{Enter}');
	await expect.element(option('#00000b')).toHaveAttribute('aria-selected', 'true');

	await press('{ArrowLeft}');
	await expect.element(tiles().nth(10)).toHaveFocus();
	await press(' ');
	await expect.element(option('#00000a')).toHaveAttribute('aria-selected', 'true');
	await expect.element(option('#00000b')).toHaveAttribute('aria-selected', 'false');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-12: «Очистить цвет» есть по умолчанию и с кнопками ставит пустой новый цвет', async () => {
	await render(example({ defaultValue: '#1e88e5' }));

	await field().click();
	await expect.element(clear()).toBeVisible();
	await clear().click();
	expect(onValueChange).not.toHaveBeenCalled();
	await expect.element(hexInput()).toHaveValue('');

	await apply().click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
	await expect.element(saturation()).not.toBeInTheDocument();
});

test('CP-12: без кнопок «Очистить цвет» отдаёт null', async () => {
	await render(example({ buttons: false, defaultValue: '#1e88e5' }));

	await field().click();
	await clear().click();
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
});

test('CP-12: с required кнопки «Очистить цвет» нет', async () => {
	await render(example({ required: true, defaultValue: '#1e88e5' }));

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await expect.element(clear()).not.toBeInTheDocument();
});

test('CP-13: ColorSwatch показывает цвет и прочерк для пустого значения', async () => {
	await render(
		<>
			<ColorSwatch value='#1e88e5'/>
			<ColorSwatch value={null}/>
		</>
	);

	await expect.element(page.getByText('#1e88e5', { exact: true })).toBeVisible();
	await expect.element(page.getByText('—', { exact: true })).toBeVisible();
});

test('CP-13: в Field видны подпись, звёздочка, ошибка и недоступность', async () => {
	const row = (disabled: boolean) => (
		<Field.Root required error='Выберите цвет'>
			<Field.Label>Цвет кузова</Field.Label>
			<Field.Control>
				<ColorPicker onValueChange={onValueChange} disabled={disabled}/>
			</Field.Control>
			<Field.Error/>
		</Field.Root>
	);
	const screen = await render(row(false));
	const control = page.getByRole('button', { name: 'Цвет кузова', exact: true });

	await expect.element(control).toBeInTheDocument();
	await expect.element(page.getByText('*')).toBeInTheDocument();
	await expect.element(page.getByText('Выберите цвет', { exact: true })).toBeVisible();
	expect(control.element().parentElement?.hasAttribute('data-invalid')).toBe(true);

	await control.click();
	await expect.element(saturation()).toBeVisible();
	await press('{Escape}');

	await screen.rerender(row(true));
	await expect.element(control).toBeDisabled();
	await control.click({ force: true });
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-13: ColorPicker внутри Field с required не показывает «Очистить цвет»', async () => {
	await render(
		<Field.Root required>
			<Field.Label>Цвет</Field.Label>
			<Field.Control><ColorPicker aria-label='Цвет' defaultValue='#1e88e5'/></Field.Control>
		</Field.Root>
	);

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await expect.element(clear()).not.toBeInTheDocument();
});

test('CP-13: недоступное и только для чтения поле не открываются', async () => {
	const screen = await render(example({ disabled: true }));

	await field().click({ force: true });
	await expect.element(saturation()).not.toBeInTheDocument();

	await screen.rerender(example({ readOnly: true }));
	await field().click({ force: true });
	await press('{Enter}');
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onOpenChange).not.toHaveBeenCalled();
});

test('CP-14: панель монтируется при открытии и размонтируется при закрытии', async () => {
	await render(example());

	expect(document.querySelector('[role="listbox"], [role="slider"]')).toBeNull();

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await paletteTab().click();
	await expect.element(palette()).toBeVisible();
	expect(document.querySelector('[role="slider"]')).toBeNull();

	await press('{Escape}');
	expect(document.querySelector('[role="listbox"], [role="slider"]')).toBeNull();
});

test('CP-15: после открытия фокус на ручке квадрата', async () => {
	await render(example());

	await field().click();
	await expect.element(saturation()).toHaveFocus();
});

test('CP-15: в палитре фокус на выбранной плитке или первой', async () => {
	const screen = await render(example({
		views: ['palette'],
		palette: ['#123456', '#ed1c24'],
		defaultValue: '#ed1c24'
	}));

	await field().click();
	await expect.element(option('#ed1c24')).toHaveFocus();
	await press('{Escape}');

	await screen.unmount();
	await render(example({
		views: ['palette'],
		palette: ['#123456', '#ed1c24'],
		defaultValue: null
	}));
	await field().click();
	await expect.element(option('#123456')).toHaveFocus();
});

test('CP-15: Tab с последнего элемента панели переходит на первый', async () => {
	await render(example());

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	const items = focusables();
	const first = items[0];
	const last = items[items.length - 1];

	if (!first || !last) {
		throw new Error('В панели нет элементов фокуса');
	}

	last.focus();
	await press('{Tab}');
	await expect.poll(() => document.activeElement).toBe(first);
	first.focus();
	await press('{Shift>}{Tab}{/Shift}');
	await expect.poll(() => document.activeElement).toBe(last);
});

test('CP-15: после закрытия клавишей или кнопкой фокус возвращается в поле', async () => {
	await render(example());

	await userEvent.tab();
	await press('{Enter}');
	await expect.element(saturation()).toBeVisible();
	await press('{Escape}');
	await expect.element(field()).toHaveFocus();

	await press('{Enter}');
	await cancel().click();
	await expect.element(field()).toHaveFocus();

	await field().click();
	await apply().click();
	await expect.element(field()).toHaveFocus();
});

test('CP-15: клик мимо оставляет фокус там, куда кликнули', async () => {
	await render(example());

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	await expect.element(next()).toHaveFocus();
});

test('CP-17: смена значения страницы сбрасывает недописанный ввод R', async () => {
	const screen = await render(example({ value: '#336699', buttons: false }));

	await field().click();
	await format().click();
	const r = page.getByLabelText('R', { exact: true });

	await r.fill('80');
	await expect.element(r).toHaveValue('80');
	await screen.rerender(example({ value: '#33aa99', buttons: false }));
	await expect.element(r).toHaveValue('51');
	await expect.element(r).toHaveFocus();
	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-17: страница поставила цвет, равный черновику: недописанный ввод всё равно сбрасывается', async () => {
	const screen = await render(example({ value: '#336699', buttons: false }));

	await field().click();
	await format().click();
	const r = page.getByLabelText('R', { exact: true });
	const g = page.getByLabelText('G', { exact: true });

	await g.fill('170');
	await press('{Tab}');
	await expect.element(hexInput()).not.toBeInTheDocument();
	await r.fill('80');
	await screen.rerender(example({ value: '#33aa99', buttons: false }));
	await expect.element(r).toHaveValue('51');
	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-15: Tab внутри панели не всплывает к предкам', async () => {
	const spy = vi.fn();

	await render(
		<StrictMode>
			<div onKeyDown={spy}>
				<ColorPicker aria-label='Цвет' onValueChange={onValueChange} onOpenChange={onOpenChange}/>
			</div>
		</StrictMode>
	);

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	const items = focusables();
	const nextItem = items[items.indexOf(saturation().element() as HTMLElement) + 1];

	expect(nextItem).toBeDefined();
	await press('{Tab}');
	expect(spy).not.toHaveBeenCalledWith(expect.objectContaining({ key: 'Tab' }));
	await expect.poll(() => document.activeElement).toBe(nextItem);
});

test('CP-18: открытие и закрытие без выбора не отдаёт значение в другой записи', async () => {
	await render(example({ buttons: false, value: 'BFE2ED' }));

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('CP-17: панель переходит на оставшийся вид и переносит фокус', async () => {
	const screen = await render(example({ defaultValue: '#ed1c24', views: ['gradient', 'palette'] }));

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	await screen.rerender(example({ defaultValue: '#ed1c24', views: ['palette'] }));
	await expect.element(palette()).toBeVisible();
	await expect.element(saturation()).not.toBeInTheDocument();
	await expect.element(option('#ed1c24')).toHaveFocus();
});

test('CP-17: новое значение страницы при открытой панели заменяет черновик', async () => {
	const screen = await render(example({ value: null, buttons: false }));

	await field().click();
	await expect.element(saturation()).toBeVisible();
	await screen.rerender(example({ value: '#336699', buttons: false }));
	await next().click();
	await expect.element(saturation()).not.toBeInTheDocument();
	expect(onValueChange).not.toHaveBeenCalled();
	expect(sampleColor()).toBe('rgb(51, 102, 153)');
});

test('CP-16: оттенок не сбрасывается при вводе серого цвета', async () => {
	await render(example({ defaultValue: '#ff0000' }));

	await field().click();
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '0');
	(hue().element() as HTMLElement).focus();

	for (let step = 0; step < 12; step += 1) {
		await press('{Shift>}{ArrowRight}{/Shift}');
	}

	await expect.element(hue()).toHaveAttribute('aria-valuenow', '120');
	await hexInput().fill('#808080');
	await press('{Enter}');
	await expect.poll(previewColor).toBe('rgb(128, 128, 128)');
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '120');
});

test('CP-16: оттенок не сбрасывается при переключении видов', async () => {
	await render(example({ defaultValue: '#ff0000' }));

	await field().click();
	(hue().element() as HTMLElement).focus();

	for (let step = 0; step < 12; step += 1) {
		await press('{Shift>}{ArrowRight}{/Shift}');
	}

	await expect.element(hue()).toHaveAttribute('aria-valuenow', '120');
	await hexInput().fill('#808080');
	await press('{Enter}');
	await expect.poll(previewColor).toBe('rgb(128, 128, 128)');
	await paletteTab().click();
	await expect.element(palette()).toBeVisible();
	await gradientTab().click();
	await expect.element(saturation()).toBeVisible();
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '120');
});

test('CP-11: Shift со стрелкой двигает точку квадрата в десять раз дальше', async () => {
	await render(example({ defaultValue: '#ffffff' }));

	await field().click();
	await expect.element(saturation()).toHaveFocus();
	await press('{ArrowRight}');
	await expect.element(hexInput()).toHaveValue('#fffcfc');
	await press('{Shift>}{ArrowRight}{/Shift}');
	await expect.element(hexInput()).toHaveValue('#ffe3e3');
});

test('CP-11: End и Home на полосе оттенка ставят края', async () => {
	await render(example({ defaultValue: '#ff0000' }));

	await field().click();
	await hue().click();
	await press('{End}');
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '359');
	await press('{Home}');
	await expect.element(hue()).toHaveAttribute('aria-valuenow', '0');
});

test('CP-1: стрелка вниз на поле открывает панель', async () => {
	await render(example());

	await field().click();
	await press('{Escape}');
	await expect.element(field()).toHaveFocus();
	await press('{ArrowDown}');
	await expect.element(saturation()).toHaveFocus();
});

test('CP-11: в палитре в порядке Tab только одна плитка', async () => {
	await render(example({ views: ['palette'], defaultValue: '#ed1c24' }));

	await field().click();
	await expect.element(option('#ed1c24')).toHaveFocus();
	await press('{Tab}');
	await expect.element(apply()).toHaveFocus();
});

test('CP-15: Tab с последней плитки, если за ней в панели ничего нет, идёт на первый элемент', async () => {
	await render(example({ views: ['palette'], buttons: false, required: true, palette: ['#123456', '#ed1c24'], defaultValue: '#123456' }));

	await field().click();
	await expect.element(option('#123456')).toHaveFocus();
	await press('{Tab}');
	await expect.element(previous()).toHaveFocus();
});
