import '#styles/tokens.css';

import { type ComponentProps, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { NumericInput } from '#components/numeric-input';
import { applyTheme } from '#storybook/themes';

import { Slider } from '.';

type Props = Partial<ComponentProps<typeof Slider>>;

const root = () => page.getByTestId('slider').element() as HTMLElement;

const track = () => {
	const element = root().querySelector('[data-slider-track]');

	if (!(element instanceof HTMLElement)) {
		throw new Error('Дорожка не найдена');
	}

	return element;
};

const selection = () => {
	const element = root().querySelector('[data-slider-selection]');

	if (!(element instanceof HTMLElement)) {
		throw new Error('Выделенный отрезок не найден');
	}

	return element;
};

const handle = (index = 0) => {
	const element = page.getByRole('slider').elements()[index];

	if (!(element instanceof HTMLElement)) {
		throw new Error('Ручка не найдена');
	}

	return element;
};

const pointer = (type: string, target: EventTarget, fraction: number) => {
	const rect = track().getBoundingClientRect();

	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		button: 0,
		pointerId: 1,
		pointerType: 'mouse',
		clientX: rect.left + rect.width * fraction,
		clientY: rect.top + rect.height / 2
	}));
};

const drag = (element: HTMLElement, fractions: readonly number[]) => {
	const [first = 0, ...rest] = fractions;

	pointer('pointerdown', element, first);
	for (const fraction of rest) {
		pointer('pointermove', element, fraction);
	}
	pointer('pointerup', element, fractions[fractions.length - 1] ?? first);
};

const clickTrack = (fraction: number) => {
	const target = track();

	pointer('pointerdown', target, fraction);
	pointer('pointerup', target, fraction);
};

const example = (props: Props = {}) => (
	<div style={{ width: 400 }}>
		<Slider data-testid='slider' {...props}/>
	</div>
);

function ControlledSlider() {
	const [value, setValue] = useState(20);

	return (
		<div style={{ width: 400 }}>
			<Slider data-testid='slider' step={10} value={value} onValueChange={setValue}/>
		</div>
	);
}

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	await userEvent.unhover(document.body);
});

afterEach(() => {
	vi.restoreAllMocks();
});

test('RS-1: у Slider одна ручка, выделение идёт от начала дорожки до значения', async () => {
	await render(example({ defaultValue: 25 }));

	expect(page.getByRole('slider').elements()).toHaveLength(1);
	const trackRect = track().getBoundingClientRect();
	const selectionRect = selection().getBoundingClientRect();

	expect(Math.abs(selectionRect.left - trackRect.left)).toBeLessThanOrEqual(2);
	expect(Math.abs(selectionRect.width - trackRect.width * 0.25)).toBeLessThanOrEqual(2);
});

test('RS-2: value 33 при шаге 10 показывается как 30 и наружу не отдаётся', async () => {
	const onValueChange = vi.fn();

	await render(example({ value: 33, step: 10, onValueChange }));

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '30');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RS-2: value 500 при max 100 показывается как 100', async () => {
	await render(example({ value: 500, max: 100 }));

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '100');
});

test('RS-2: шаг 0.01 от 0.5 даёт 0.51 без хвоста округления', async () => {
	const onValueChange = vi.fn();

	await render(example({ defaultValue: 0.5, step: 0.01, onValueChange }));
	handle().focus();
	await userEvent.keyboard('{ArrowRight}');

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '0.51');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(0.51);
});

test('RS-3: перетаскивание Slider на долю 0.5 даёт 50', async () => {
	await render(example({ defaultValue: 0 }));

	drag(handle(), [0, 0.5]);

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '50');
});

test('RS-3: перетаскивание на долю 0.234 при шаге 10 даёт 20', async () => {
	await render(example({ defaultValue: 0, step: 10 }));

	drag(handle(), [0, 0.234]);

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '20');
});

test('RS-3: контролируемый Slider обновляет значение при перетаскивании', async () => {
	await render(<ControlledSlider/>);

	drag(handle(), [0.2, 0.5]);

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '50');
});

test.each([
	['{ArrowRight}', '51'],
	['{ArrowUp}', '51'],
	['{ArrowLeft}', '49'],
	['{ArrowDown}', '49'],
	['{PageUp}', '60'],
	['{PageDown}', '40'],
	['{Home}', '0'],
	['{End}', '100']
])('RS-5: клавиша %s при значении 50 даёт %s', async (key, expected) => {
	await render(example({ defaultValue: 50, step: 1, largeStep: 10 }));
	handle().focus();
	await userEvent.keyboard(key);

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', expected);
});

test('RS-6: перетаскивание вызывает onValueChange на каждом движении, onValueCommit один раз', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(example({ defaultValue: 50, onValueChange, onValueCommit }));

	drag(handle(), [0.5, 0.6, 0.7, 0.8]);

	expect(onValueChange.mock.calls).toEqual([[60], [70], [80]]);
	expect(onValueCommit.mock.calls).toEqual([[80]]);
});

test('RS-6: нажатие клавиши вызывает onValueChange и onValueCommit по разу', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(example({ defaultValue: 50, onValueChange, onValueCommit }));
	handle().focus();
	await userEvent.keyboard('{ArrowRight}');

	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(51);
	expect(onValueCommit).toHaveBeenCalledExactlyOnceWith(51);
});

test('RS-6: Home на минимальном значении не вызывает событий', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(example({ defaultValue: 0, onValueChange, onValueCommit }));
	handle().focus();
	await userEvent.keyboard('{Home}');

	expect(onValueChange).not.toHaveBeenCalled();
	expect(onValueCommit).not.toHaveBeenCalled();
});

test('RS-6: перетаскивание без изменения значения не вызывает onValueCommit', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(example({ defaultValue: 50, onValueChange, onValueCommit }));

	drag(handle(), [0.5, 0.5]);

	expect(onValueChange).not.toHaveBeenCalled();
	expect(onValueCommit).not.toHaveBeenCalled();
});

test('RS-7: подсказка появляется при фокусе и наведении, после blur её нет', async () => {
	await render(example({ defaultValue: 50, formatValue: (value: number) => `${String(value)} мин` }));

	expect(page.getByRole('tooltip').query()).toBeNull();

	handle().focus();
	await expect.element(page.getByRole('tooltip')).toHaveTextContent('50 мин');

	handle().blur();
	await expect.poll(() => page.getByRole('tooltip').query()).toBeNull();

	await userEvent.hover(page.getByRole('slider'));
	await expect.element(page.getByRole('tooltip')).toHaveTextContent('50 мин');
});

test('RS-7: во время перетаскивания подсказка показывает новое значение', async () => {
	await render(example({ defaultValue: 50, formatValue: (value: number) => `${String(value)} мин` }));

	pointer('pointerdown', handle(), 0.5);
	pointer('pointermove', handle(), 0.6);

	await expect.element(page.getByRole('tooltip')).toHaveTextContent('60 мин');
});

test('RS-8: aria-label корня переходит на ручку, атрибуты значения заполнены', async () => {
	await render(
		<div style={{ width: 400 }}>
			<Slider
				data-testid='slider'
				aria-label='Громкость'
				min={10}
				max={90}
				defaultValue={50}
				formatValue={(value: number) => `${String(value)}%`}
			/>
		</div>
	);

	const slider = page.getByRole('slider', { name: 'Громкость', exact: true });

	await expect.element(slider).toHaveAttribute('aria-valuemin', '10');
	await expect.element(slider).toHaveAttribute('aria-valuemax', '90');
	await expect.element(slider).toHaveAttribute('aria-valuenow', '50');
	await expect.element(slider).toHaveAttribute('aria-valuetext', '50%');
	await expect.element(slider).toHaveAttribute('aria-orientation', 'horizontal');
	expect(slider.element().getAttribute('aria-label')?.trim()).toBe('Громкость');
});

test('RS-8: Tab идёт от кнопки до к ручке и к кнопке после', async () => {
	await render(
		<>
			<button type='button'>До</button>
			<div style={{ width: 400 }}>
				<Slider data-testid='slider' aria-label='Громкость'/>
			</div>
			<button type='button'>После</button>
		</>
	);

	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'До', exact: true })).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('slider')).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'После', exact: true })).toHaveFocus();
});

test('RS-9: disabled убирает ручку из Tab и не даёт менять значение', async () => {
	const onValueChange = vi.fn();

	await render(
		<>
			<button type='button'>До</button>
			<div style={{ width: 400 }}>
				<Slider data-testid='slider' disabled defaultValue={30} onValueChange={onValueChange}/>
			</div>
			<button type='button'>После</button>
		</>
	);

	const slider = page.getByRole('slider');

	expect(handle().tabIndex).toBe(-1);
	await expect.element(slider).toHaveAttribute('aria-disabled', 'true');
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'До', exact: true })).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'После', exact: true })).toHaveFocus();

	drag(handle(), [0.3, 0.8]);
	clickTrack(0.8);
	await expect.element(slider).toHaveAttribute('aria-valuenow', '30');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RS-9: readOnly оставляет фокус, но не меняет значение', async () => {
	const onValueChange = vi.fn();

	await render(example({ readOnly: true, defaultValue: 30, onValueChange }));

	const slider = page.getByRole('slider');

	handle().focus();
	expect(document.activeElement).toBe(handle());
	await expect.element(slider).toHaveAttribute('aria-readonly', 'true');

	await userEvent.keyboard('{ArrowRight}');
	await userEvent.keyboard('{PageUp}');
	drag(handle(), [0.3, 0.8]);
	clickTrack(0.8);

	await expect.element(slider).toHaveAttribute('aria-valuenow', '30');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RS-10: Field и prop invalid ставят data-invalid на корень', async () => {
	const screen = await render(
		<Field.Root error='Неверное значение'>
			<Field.Label>Громкость</Field.Label>
			<Field.Control>
				<Slider data-testid='slider' defaultValue={50}/>
			</Field.Control>
		</Field.Root>
	);

	expect(root().hasAttribute('data-invalid')).toBe(true);
	expect(page.getByLabelText('Громкость', { exact: true }).element()).toBe(handle());

	await screen.rerender(
		<Field.Root>
			<Field.Label>Громкость</Field.Label>
			<Field.Control>
				<Slider data-testid='slider' defaultValue={50}/>
			</Field.Control>
		</Field.Root>
	);
	expect(root().hasAttribute('data-invalid')).toBe(false);

	await screen.rerender(<Slider data-testid='slider' invalid/>);
	expect(root().hasAttribute('data-invalid')).toBe(true);
});

test('RS-11: Slider занимает ширину 400 и высоту NumericInput', async () => {
	await render(
		<>
			<div style={{ width: 400 }}>
				<Slider data-testid='slider'/>
			</div>
			<div data-testid='numeric' style={{ width: 400 }}>
				<NumericInput/>
			</div>
		</>
	);

	const sliderRect = root().getBoundingClientRect();
	const numericRect = page.getByTestId('numeric').element().getBoundingClientRect();

	expect(Math.abs(sliderRect.width - 400)).toBeLessThanOrEqual(1);
	expect(Math.abs(sliderRect.height - numericRect.height)).toBeLessThanOrEqual(1);
});

test('RS-12: при min=max ручка стоит на значении, события не вызываются, ошибок нет', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();
	const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);

	await render(example({ min: 5, max: 5, onValueChange, onValueCommit }));

	const slider = page.getByRole('slider');

	await expect.element(slider).toHaveAttribute('aria-valuenow', '5');
	handle().focus();
	await userEvent.keyboard('{ArrowRight}');
	drag(handle(), [0.5, 0.8]);
	clickTrack(0.8);

	expect(onValueChange).not.toHaveBeenCalled();
	expect(onValueCommit).not.toHaveBeenCalled();
	expect(errors).not.toHaveBeenCalled();
});

test('RS-2: значение между шагами показывается ближайшим шагом, а не меньшим', async () => {
	await render(example({ min: 0, max: 100, step: 10, value: 36 }));

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '40');
});

test('RS-2: дробный шаг 0.1 не копит хвост плавающей точки', async () => {
	const onValueChange = vi.fn();

	await render(example({ min: 0, max: 1, step: 0.1, defaultValue: 0.2, onValueChange }));

	page.getByRole('slider').element().focus();
	await userEvent.keyboard('{ArrowRight}');

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '0.3');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(0.3);
});

test('RS-5: без largeStep PageUp сдвигает на десять шагов', async () => {
	await render(example({ min: 0, max: 100, step: 2, defaultValue: 50 }));

	page.getByRole('slider').element().focus();
	await userEvent.keyboard('{PageUp}');

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '70');
});

test('RS-5: после смены значения страницей клавиши считают от нового значения', async () => {
	const onValueChange = vi.fn();
	const screen = await render(example({ min: 0, max: 100, value: 20, onValueChange }));

	page.getByRole('slider').element().focus();
	await screen.rerender(example({ min: 0, max: 100, value: 70, onValueChange }));
	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '70');
	await userEvent.keyboard('{ArrowRight}');

	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(71);
});

test('RS-3: на телефоне палец тянет ручку, а не прокручивает страницу', async () => {
	await render(example());

	expect(getComputedStyle(root()).touchAction).toBe('none');
});

test('RS-2: min 0.05 и шаг 0.1 показывают значения 0.05 и 0.15 без лишнего знака', async () => {
	const screen = await render(example({ min: 0.05, max: 1, step: 0.1, value: 0.05 }));

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '0.05');

	await screen.rerender(example({ min: 0.05, max: 1, step: 0.1, value: 0.15 }));
	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '0.15');
});

test('RS-2: min 0.05 и шаг 0.1 от 0.05 по стрелке вправо дают 0.15', async () => {
	const onValueChange = vi.fn();

	await render(example({ min: 0.05, max: 1, step: 0.1, defaultValue: 0.05, onValueChange }));

	handle().focus();
	await userEvent.keyboard('{ArrowRight}');

	await expect.element(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '0.15');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(0.15);
});

test('RS-1: ref страницы получает корень ползунка', async () => {
	const ref = { current: null as HTMLDivElement | null };

	await render(example({ ref }));

	expect(ref.current).toBe(root());
});
