import '#styles/tokens.css';

import { type ComponentProps, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { Field } from '#components/field';
import { Form, FormField, useForm } from '#components/form';
import { KitProvider } from '#components/kit-provider';
import { NumericInput } from '#components/numeric-input';
import { applyTheme } from '#storybook/themes';

import { RangeSlider } from '.';

type Props = Partial<ComponentProps<typeof RangeSlider>>;

const root = () => page.getByTestId('range').element() as HTMLElement;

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

const handles = () => page.getByRole('slider');

const handle = (index: number) => {
	const element = handles().elements()[index];

	if (!(element instanceof HTMLElement)) {
		throw new Error('Ручка не найдена');
	}

	return element;
};

const pointer = (type: string, target: EventTarget, fraction: number, pointerId = 1) => {
	const rect = track().getBoundingClientRect();

	target.dispatchEvent(new PointerEvent(type, {
		bubbles: true,
		button: 0,
		pointerId,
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
		<RangeSlider data-testid='range' defaultValue={[20, 60]} {...props}/>
	</div>
);

function ControlledRangeSlider() {
	const [value, setValue] = useState<[number, number]>([20, 60]);

	return (
		<div style={{ width: 400 }}>
			<RangeSlider data-testid='range' value={value} onValueChange={setValue}/>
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

test('RS-1: у RangeSlider две ручки, отрезок занимает нужную часть дорожки', async () => {
	await render(example({ min: 0, max: 100, defaultValue: [20, 60] }));

	expect(handles().elements()).toHaveLength(2);
	expect(root().getAttribute('role')).toBe('group');
	const trackRect = track().getBoundingClientRect();
	const selectionRect = selection().getBoundingClientRect();

	expect(Math.abs(selectionRect.left - (trackRect.left + trackRect.width * 0.2))).toBeLessThanOrEqual(2);
	expect(Math.abs(selectionRect.width - trackRect.width * 0.4)).toBeLessThanOrEqual(2);
});

test('RS-2: value [70, 30] показывается как [30, 70] и наружу не отдаётся', async () => {
	const onValueChange = vi.fn();

	await render(example({ value: [70, 30], onValueChange }));

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '30');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '70');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RS-3: клик по дорожке переносит ближайшую ручку', async () => {
	const onValueChange = vi.fn();

	await render(example({ onValueChange }));

	clickTrack(0.9);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '20');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '90');

	clickTrack(0.1);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '10');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '90');
	expect(onValueChange.mock.calls).toEqual([[[20, 90]], [[10, 90]]]);
});

test('RS-3: контролируемый RangeSlider обновляется кликом по дорожке', async () => {
	await render(<ControlledRangeSlider/>);

	clickTrack(0.9);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '20');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '90');
});

test('RS-4: первая ручка упирается во вторую и не идёт дальше', async () => {
	const onValueChange = vi.fn();

	await render(example({ onValueChange }));

	drag(handle(0), [0.2, 0.9]);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '60');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '60');

	onValueChange.mockClear();
	handle(0).focus();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '60');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RS-4: вторая ручка упирается в первую', async () => {
	await render(example());

	drag(handle(1), [0.6, 0.1]);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '20');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '20');
});

test('RS-3: нажатие на ручку мимо её центра значение не меняет', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(example({ min: 0, max: 600, defaultValue: [0, 600], onValueChange, onValueCommit }));

	drag(handle(1), [0.99]);

	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '600');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onValueCommit).not.toHaveBeenCalled();
});

test('RS-4: ручки сошлись у максимума, тянут влево: двигается первая', async () => {
	const onValueCommit = vi.fn();

	await render(example({ min: 0, max: 600, defaultValue: [600, 600], onValueCommit }));

	drag(handle(1), [1, 0.5]);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '300');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '600');
	expect(onValueCommit).toHaveBeenCalledExactlyOnceWith([300, 600]);
});

test('RS-4: ручки сошлись у минимума, тянут вправо: двигается вторая', async () => {
	await render(example({ min: 0, max: 600, defaultValue: [0, 0] }));

	drag(handle(0), [0, 0.5]);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '0');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '300');
});

test('RS-5: End на первой ручке упирает обе в максимум', async () => {
	await render(example());

	handle(0).focus();
	await userEvent.keyboard('{End}');

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '60');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '60');
});

test('RS-5: Home на второй ручке упирает обе в минимум', async () => {
	await render(example());

	handle(1).focus();
	await userEvent.keyboard('{Home}');

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '20');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '20');
});

test('RS-5: стрелки и PageUp двигают выбранную ручку на step и largeStep', async () => {
	await render(example({ step: 1, largeStep: 10 }));

	handle(0).focus();
	await userEvent.keyboard('{ArrowRight}{PageUp}{ArrowDown}');

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '30');
});

test('RS-6: перетаскивание второй ручки отдаёт пару значений на каждом движении', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(example({ onValueChange, onValueCommit }));

	drag(handle(1), [0.6, 0.7, 0.8]);

	expect(onValueChange.mock.calls).toEqual([[[20, 70]], [[20, 80]]]);
	expect(onValueCommit.mock.calls).toEqual([[[20, 80]]]);
});

test('RS-7: подсказка второй ручки показывает её значение', async () => {
	await render(example({ formatValue: (value: number) => `${String(value)} мин` }));

	handle(1).focus();
	await expect.element(page.getByRole('tooltip')).toHaveTextContent('60 мин');
});

test('RS-8: Tab идёт по ручкам, у ручек подписи и атрибуты значения', async () => {
	await render(
		<>
			<button type='button'>До</button>
			<div style={{ width: 400 }}>
				<RangeSlider
					data-testid='range'
					defaultValue={[20, 60]}
					min={0}
					max={100}
					formatValue={(value: number) => `${String(value)} мин`}
				/>
			</div>
			<button type='button'>После</button>
		</>
	);

	const first = page.getByRole('slider', { name: 'Начало диапазона', exact: true });
	const second = page.getByRole('slider', { name: 'Конец диапазона', exact: true });

	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'До', exact: true })).toHaveFocus();
	await userEvent.tab();
	await expect.element(first).toHaveFocus();
	await userEvent.tab();
	await expect.element(second).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'После', exact: true })).toHaveFocus();

	await expect.element(first).toHaveAttribute('aria-valuemin', '0');
	await expect.element(first).toHaveAttribute('aria-valuemax', '100');
	await expect.element(first).toHaveAttribute('aria-valuenow', '20');
	await expect.element(first).toHaveAttribute('aria-valuetext', '20 мин');
	await expect.element(second).toHaveAttribute('aria-valuenow', '60');
	await expect.element(second).toHaveAttribute('aria-valuetext', '60 мин');
	await expect.element(first).toHaveAttribute('aria-orientation', 'horizontal');
});

test('RS-9: disabled убирает ручки из Tab, readOnly не даёт менять значение', async () => {
	const onValueChange = vi.fn();
	const screen = await render(example({ disabled: true, onValueChange }));

	expect(handle(0).tabIndex).toBe(-1);
	expect(handle(1).tabIndex).toBe(-1);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-disabled', 'true');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-disabled', 'true');

	drag(handle(1), [0.6, 0.9]);
	clickTrack(0.9);
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '60');
	expect(onValueChange).not.toHaveBeenCalled();

	await screen.rerender(example({ readOnly: true, onValueChange }));
	await expect.element(handles().nth(0)).toHaveAttribute('aria-readonly', 'true');
	handle(0).focus();
	expect(document.activeElement).toBe(handle(0));
	await userEvent.keyboard('{ArrowRight}');
	drag(handle(1), [0.6, 0.9]);
	clickTrack(0.9);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '20');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '60');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RS-10: подпись поля находит первую ручку, ошибка поля и invalid красят корень', async () => {
	const onErrorClear = vi.fn();
	const screen = await render(
		<Field.Root error='Неверное время' onErrorClear={onErrorClear}>
			<Field.Label>Время</Field.Label>
			<Field.Control>
				<RangeSlider data-testid='range' defaultValue={[20, 60]}/>
			</Field.Control>
		</Field.Root>
	);

	const labelled = page.getByLabelText('Время', { exact: true });

	expect(labelled.element()).toBe(handle(0));
	expect(root().hasAttribute('data-invalid')).toBe(true);

	handle(0).focus();
	await userEvent.keyboard('{ArrowRight}');
	expect(onErrorClear).toHaveBeenCalledOnce();

	await screen.rerender(
		<Field.Root>
			<Field.Label>Время</Field.Label>
			<Field.Control>
				<RangeSlider data-testid='range' defaultValue={[20, 60]}/>
			</Field.Control>
		</Field.Root>
	);
	expect(root().hasAttribute('data-invalid')).toBe(false);

	await screen.rerender(
		<div style={{ width: 400 }}>
			<RangeSlider data-testid='range' invalid defaultValue={[20, 60]}/>
		</div>
	);
	expect(root().hasAttribute('data-invalid')).toBe(true);
});

test('RS-11: RangeSlider занимает ширину 400 и высоту NumericInput', async () => {
	await render(
		<>
			<div style={{ width: 400 }}>
				<RangeSlider data-testid='range'/>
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

test('RS-12: при min=max обе ручки стоят на 5, события не вызываются, ошибок нет', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();
	const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);

	await render(example({ min: 5, max: 5, onValueChange, onValueCommit }));

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '5');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '5');
	handle(0).focus();
	await userEvent.keyboard('{ArrowRight}');
	drag(handle(1), [0.5, 0.8]);
	clickTrack(0.8);

	expect(onValueChange).not.toHaveBeenCalled();
	expect(onValueCommit).not.toHaveBeenCalled();
	expect(errors).not.toHaveBeenCalled();
});

test('RS-11: ручки на краях не вылезают за ползунок', async () => {
	await render(example({ min: 0, max: 100, defaultValue: [0, 100] }));

	const box = root().getBoundingClientRect();
	const first = handle(0).getBoundingClientRect();
	const second = handle(1).getBoundingClientRect();

	expect(first.left).toBeGreaterThanOrEqual(box.left - 0.5);
	expect(second.right).toBeLessThanOrEqual(box.right + 0.5);
});

interface RangeFormValues {
	range: [number, number];
}

function RangeForm({ onSave }: { onSave: (values: RangeFormValues) => void }) {
	const form = useForm<RangeFormValues>({
		initial: { range: [20, 60] },
		validate: () => ({ range: 'Неверный диапазон' }),
		onSave
	});

	return (
		<KitProvider locale='ru'>
			<Form form={form}>
				<FormField form={form} name='range' label='Диапазон'>
					{(field) => <RangeSlider data-testid='range' {...field}/>}
				</FormField>
				<Button type='submit'>Сохранить</Button>
			</Form>
		</KitProvider>
	);
}

test.each(['span', 'div', 'label'] as const)(
	'RS-10: клик по подписи Field с тегом %s ставит фокус в первую ручку',
	async (labelTag) => {
		await render(
			<KitProvider labelTag={labelTag}>
				<Field.Root>
					<Field.Label>Диапазон</Field.Label>
					<Field.Control>
						<RangeSlider data-testid='range' defaultValue={[20, 60]}/>
					</Field.Control>
				</Field.Root>
			</KitProvider>
		);

		await userEvent.click(page.getByText('Диапазон'));
		expect(document.activeElement).toBe(handle(0));
	}
);

test('FM-7: при ошибке сохранения фокус встаёт в первую ручку формы', async () => {
	const onSave = vi.fn();

	await render(<RangeForm onSave={onSave}/>);

	await userEvent.click(page.getByRole('button', { name: 'Сохранить', exact: true }));

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(handles().nth(0)).toHaveFocus();
});

test('RS-9: fieldset disabled без перерисовки отключает ручки и приглушает вид', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(
		<fieldset data-testid='fieldset' style={{ border: 0, padding: 0, margin: 0, width: 400 }}>
			<RangeSlider data-testid='range' defaultValue={[20, 60]} onValueChange={onValueChange} onValueCommit={onValueCommit}/>
		</fieldset>
	);
	const fieldset = page.getByTestId('fieldset').element() as HTMLFieldSetElement;

	fieldset.disabled = true;

	await expect.poll(() => handle(0).tabIndex).toBe(-1);
	expect(handle(1).tabIndex).toBe(-1);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-disabled', 'true');
	expect(root().hasAttribute('data-disabled')).toBe(true);
	expect(getComputedStyle(root()).opacity).not.toBe('1');

	handle(0).focus();
	await userEvent.keyboard('{ArrowRight}');
	drag(handle(0), [0.2, 0.8]);
	clickTrack(0.8);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '20');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '60');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onValueCommit).not.toHaveBeenCalled();
});

test.each([
	['disabled', true],
	['readOnly', false]
] as const)('RS-9: %s во время перетаскивания закрывает сессию без движения и commit', async (_, isDisabled) => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();
	const screen = await render(example({ onValueChange, onValueCommit }));

	pointer('pointerdown', handle(0), 0.2);
	pointer('pointermove', handle(0), 0.3);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '30');
	onValueChange.mockClear();

	await screen.rerender(example({ ...(isDisabled ? { disabled: true } : { readOnly: true }), onValueChange, onValueCommit }));
	await expect.element(handles().nth(0)).toHaveAttribute(isDisabled ? 'aria-disabled' : 'aria-readonly', 'true');

	pointer('pointermove', handle(0), 0.5);
	pointer('pointerup', handle(0), 0.5);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '30');
	expect(onValueChange).not.toHaveBeenCalled();
	expect(onValueCommit).not.toHaveBeenCalled();
});

test('RS-6: второй указатель во время перетаскивания игнорируется', async () => {
	const onValueChange = vi.fn();
	const onValueCommit = vi.fn();

	await render(example({ onValueChange, onValueCommit }));

	pointer('pointerdown', handle(0), 0.2, 1);
	pointer('pointermove', handle(0), 0.3, 1);
	pointer('pointerdown', handle(1), 0.6, 2);
	pointer('pointermove', handle(1), 0.9, 2);
	pointer('pointermove', handle(0), 0.4, 1);
	pointer('pointerup', handle(0), 0.4, 1);
	pointer('pointerup', handle(1), 0.9, 2);

	expect(onValueChange.mock.calls).toEqual([[[30, 60]], [[40, 60]]]);
	expect(onValueCommit.mock.calls).toEqual([[[40, 60]]]);
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '40');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '60');
});

test('RS-6: внешняя смена значения во время перетаскивания берётся в сессию', async () => {
	const onValueChange = vi.fn();
	const screen = await render(example({ value: [20, 60], onValueChange }));

	pointer('pointerdown', handle(0), 0.2);
	pointer('pointermove', handle(0), 0.3);
	await screen.rerender(example({ value: [40, 50], onValueChange }));
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '40');

	onValueChange.mockClear();
	pointer('pointermove', handle(0), 0.45);
	pointer('pointerup', handle(0), 0.45);

	expect(onValueChange).toHaveBeenCalledExactlyOnceWith([45, 50]);
});

test('RS-4: при сошедшихся ручках направление берётся от точки нажатия', async () => {
	await render(example({ min: 0, max: 100, defaultValue: [50, 50] }));

	pointer('pointerdown', handle(1), 0.6);
	pointer('pointermove', handle(1), 0.55);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '50');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '50');

	pointer('pointermove', handle(1), 0.45);
	pointer('pointerup', handle(1), 0.45);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '45');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '50');
});

test('RS-4: при сдвиге сошедшихся ручек фокус, подсказка и стрелки переходят на сдвинутую ручку', async () => {
	await render(example({
		min: 0,
		max: 100,
		defaultValue: [50, 50],
		formatValue: (value: number) => `${String(value)} мин`
	}));

	pointer('pointerdown', handle(1), 0.6);
	pointer('pointermove', handle(1), 0.4);
	pointer('pointerup', handle(1), 0.4);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '40');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '50');
	expect(document.activeElement).toBe(handle(0));
	await expect.element(page.getByRole('tooltip')).toHaveTextContent('40 мин');

	await userEvent.keyboard('{ArrowRight}');
	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '41');
	await expect.element(handles().nth(1)).toHaveAttribute('aria-valuenow', '50');
});

test('RS-9: ползунок заблокировали посреди перетаскивания и вернули: новое перетаскивание работает', async () => {
	const screen = await render(example({ min: 0, max: 100, defaultValue: [20, 60] }));

	pointer('pointerdown', handle(0), 0.2);
	await screen.rerender(example({ min: 0, max: 100, defaultValue: [20, 60], disabled: true }));
	pointer('pointerup', handle(0), 0.2);
	await screen.rerender(example({ min: 0, max: 100, defaultValue: [20, 60] }));

	drag(handle(0), [0.2, 0.4]);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '40');
});

test('RS-9: блокировка посреди перетаскивания закрывает его, даже если её сразу сняли', async () => {
	const onValueCommit = vi.fn();
	const screen = await render(example({ min: 0, max: 100, defaultValue: [20, 60], onValueCommit }));

	pointer('pointerdown', handle(0), 0.2);
	pointer('pointermove', handle(0), 0.3);
	await screen.rerender(example({ min: 0, max: 100, defaultValue: [20, 60], onValueCommit, readOnly: true }));
	await screen.rerender(example({ min: 0, max: 100, defaultValue: [20, 60], onValueCommit }));
	pointer('pointermove', handle(0), 0.4);
	pointer('pointerup', handle(0), 0.4);

	await expect.element(handles().nth(0)).toHaveAttribute('aria-valuenow', '30');
	expect(onValueCommit).not.toHaveBeenCalled();
});

test('RS-10: подпись поля пропускает заблокированный ползунок и ставит фокус в следующий контрол', async () => {
	await render(
		<Field.Root>
			<Field.Label>Диапазон</Field.Label>
			<Field.Control>
				<RangeSlider data-testid='range' defaultValue={[20, 60]} disabled/>
				<NumericInput aria-label='Число'/>
			</Field.Control>
		</Field.Root>
	);

	await userEvent.click(page.getByText('Диапазон'));

	await expect.element(page.getByRole('textbox', { name: 'Число' })).toHaveFocus();
});

test('RS-6: страница берёт значение только по onValueCommit: отпускание после паузы всё равно его отдаёт', async () => {
	const onValueCommit = vi.fn();

	await render(example({ min: 0, max: 100, value: [20, 60], onValueCommit }));

	pointer('pointerdown', handle(0), 0.2);
	pointer('pointermove', handle(0), 0.3);
	await expect.element(page.getByRole('tooltip')).toBeInTheDocument();
	await new Promise((resolve) => {
		setTimeout(resolve, 50);
	});
	pointer('pointerup', handle(0), 0.3);

	expect(onValueCommit).toHaveBeenCalledExactlyOnceWith([30, 60]);
});
