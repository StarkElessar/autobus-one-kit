import '#styles/tokens.css';

import { useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { Input } from '#components/input';
import { KitProvider, type LabelTag } from '#components/kit-provider';
import { applyTheme } from '#storybook/themes';

import { Field } from './index';

const errorColor = 'rgb(220, 53, 69)';
const borderColor = 'rgb(163, 208, 228)';

const byId = (id: string) => page.getByTestId(id).element() as HTMLElement;
/** Рамка поля ввода. */
const frame = (id: string) => byId(id).parentElement as HTMLElement;
const frameColor = (id: string) => getComputedStyle(frame(id)).borderColor;
const width = (element: Element) => element.getBoundingClientRect().width;

beforeEach(() => {
	applyTheme('classic');
});

test('FD-1: ошибка подсвечивает оба контрола внутри, текст виден только с Field.Error', async () => {
	const controls = (
		<Field.Control>
			<Input data-testid='first'/>
			<Input data-testid='second'/>
		</Field.Control>
	);
	const screen = await render(<Field.Root error='Нужна цена'>{controls}</Field.Root>);

	expect([frameColor('first'), frameColor('second')]).toEqual([errorColor, errorColor]);
	expect(page.getByText('Нужна цена').query()).toBeNull();

	await screen.rerender(<Field.Root error='Нужна цена'>{controls}<Field.Error/></Field.Root>);
	expect(getComputedStyle(page.getByText('Нужна цена').element()).color).toBe(errorColor);
});

test('FD-1: хватает или ошибки поля, или invalid у контрола', async () => {
	await render(
		<>
			<Field.Root><Field.Control><Input data-testid='own' invalid/></Field.Control></Field.Root>
			<Field.Root error='Нет'><Field.Control><Input data-testid='field' invalid={false}/></Field.Control></Field.Root>
		</>
	);

	expect([frameColor('own'), frameColor('field')]).toEqual([errorColor, errorColor]);
});

test.each([undefined, null, ''])('FD-1: %j это не ошибка', async (error) => {
	await render(
		<Field.Root error={error}>
			<Field.Control><Input data-testid='input'/></Field.Control>
			<Field.Error data-testid='error'/>
		</Field.Root>
	);

	expect(frameColor('input')).toBe(borderColor);
	expect(page.getByTestId('error').query()).toBeNull();
});

test('FD-2: правка при ошибке вызывает onErrorClear после onValueChange, без ошибки не вызывает', async () => {
	const onValueChange = vi.fn();
	const onErrorClear = vi.fn();
	const row = (error?: string) => (
		<Field.Root error={error} onErrorClear={onErrorClear}>
			<Field.Control><Input onValueChange={onValueChange}/></Field.Control>
		</Field.Root>
	);
	const screen = await render(row());

	await userEvent.keyboard('{Tab}а');
	expect(onErrorClear).not.toHaveBeenCalled();

	await screen.rerender(row('Текст'));
	expect(onErrorClear).not.toHaveBeenCalled();

	onValueChange.mockClear();
	await userEvent.keyboard('б');
	expect(onErrorClear).toHaveBeenCalledOnce();
	expect(onErrorClear).toHaveBeenCalledAfter(onValueChange);
});

test('FD-2: та же ошибка второй раз снова подсвечивает', async () => {
	function Page() {
		const [error, setError] = useState<string>();

		return (
			<>
				<Field.Root
					error={error}
					onErrorClear={() => {
						setError(undefined);
					}}
				>
					<Field.Control><Input data-testid='input' style={{ transition: 'none' }}/></Field.Control>
				</Field.Root>
				<Button
					onClick={() => {
						setError('Сервер против');
					}}
				>
					Сохранить
				</Button>
			</>
		);
	}

	await render(<Page/>);
	frame('input').style.transition = 'none';

	for (const letter of ['а', 'б']) {
		await page.getByRole('button').click();
		expect(frameColor('input')).toBe(errorColor);

		await page.getByTestId('input').click();
		expect(frameColor('input')).toBe(errorColor);

		await userEvent.keyboard(letter);
		expect(frameColor('input')).not.toBe(errorColor);
	}
});

test('FD-3: required рисует звёздочку и не запрещает пустое значение', async () => {
	await render(
		<Field.Root required>
			<Field.Label>Цена</Field.Label>
			<Field.Control><Input data-testid='input'/></Field.Control>
		</Field.Root>
	);

	expect(getComputedStyle(page.getByText('*').element()).color).toBe(errorColor);
	expect((byId('input') as HTMLInputElement).validity.valid).toBe(true);
	expect(frameColor('input')).toBe(borderColor);
});

test('FD-4: подпись 3 колонки, переменная формы, labelColumns важнее', async () => {
	const row = (id: string, labelColumns?: 5) => (
		<Field.Root labelColumns={labelColumns}>
			<Field.Label data-testid={id}>Цена</Field.Label>
			<Field.Control><Input data-testid={`${id}-input`}/></Field.Control>
		</Field.Root>
	);

	await render(
		<>
			<style>{'.form { --autobus-field-label-width: calc(100% * 4 / 12); }'}</style>
			<div style={{ width: 600 }}>
				{row('default')}
				<div className='form'>
					{row('form')}
					{row('own', 5)}
				</div>
			</div>
		</>
	);

	expect(['default', 'form', 'own'].map((id) => [width(byId(id)), width(frame(`${id}-input`))]))
		.toEqual([[150, 450], [200, 400], [250, 350]]);
});

test('FD-4: длинная подпись переносится и не сжимает контрол', async () => {
	await render(
		<div style={{ width: 400 }}>
			<Field.Root>
				<Field.Label data-testid='label'>Предполагаемая стоимость дополнительного оборудования</Field.Label>
				<Field.Control><Input data-testid='input'/></Field.Control>
			</Field.Root>
		</div>
	);

	expect([width(byId('label')), width(frame('input'))]).toEqual([100, 300]);
	expect(byId('label').scrollWidth).toBeLessThanOrEqual(100);
});

test('текст ошибки стоит под контролом и не сдвигает подпись', async () => {
	const row = (error?: string) => (
		<Field.Root error={error}>
			<Field.Label data-testid='label'>Цена</Field.Label>
			<Field.Control><Input data-testid='input'/></Field.Control>
			<Field.Error data-testid='error'/>
		</Field.Root>
	);
	const screen = await render(row());
	const labelTop = byId('label').getBoundingClientRect().top;

	await screen.rerender(row('Нужна цена'));

	const input = frame('input').getBoundingClientRect();
	const error = byId('error').getBoundingClientRect();

	expect([error.left, error.top >= input.bottom]).toEqual([input.left, true]);
	expect(byId('label').getBoundingClientRect().top).toBe(labelTop);
});

test('FD-5: клик по подписи ставит фокус в первый доступный контрол и не нажимает его', async () => {
	const onClick = vi.fn();

	await render(
		<Field.Root>
			<Field.Label>Цена</Field.Label>
			<Field.Control>
				<Input disabled/>
				<Button data-testid='button' onClick={onClick}>Выбрать</Button>
				<Input/>
			</Field.Control>
		</Field.Root>
	);

	await page.getByText('Цена').click();
	expect(document.activeElement).toBe(byId('button'));
	expect(onClick).not.toHaveBeenCalled();
});

test('FD-5: скрытый контрол пропускается', async () => {
	await render(
		<Field.Root>
			<Field.Label>Цена</Field.Label>
			<Field.Control>
				<input type='hidden'/>
				<div hidden><Input/></div>
				<Input data-testid='input'/>
			</Field.Control>
		</Field.Root>
	);

	await page.getByText('Цена').click();
	expect(document.activeElement).toBe(byId('input'));
});

test.each(['span', 'div', 'label'] as const)('FD-5: клик по ссылке и кнопке внутри подписи %s достаётся им', async (tag) => {
	const onClick = vi.fn();

	await render(
		<KitProvider labelTag={tag}>
			<Field.Root>
				<Field.Label>
					<span>Цена</span>
					<a href='#help'><b>Справка</b></a>
					<button type='button' onClick={onClick}>Подробнее</button>
				</Field.Label>
				<Field.Control><Input data-testid='input'/></Field.Control>
			</Field.Root>
		</KitProvider>
	);

	await page.getByText('Справка').click();
	expect(location.hash).toBe('#help');
	expect(document.activeElement).not.toBe(byId('input'));

	await page.getByText('Подробнее').click();
	expect(onClick).toHaveBeenCalledOnce();
	expect(document.activeElement).not.toBe(byId('input'));

	// у <label> браузер сам нажал бы вложенную кнопку
	await page.getByText('Цена').click();
	expect(onClick).toHaveBeenCalledOnce();
	expect(document.activeElement).toBe(byId('input'));
});

/** Общие стили на label на страницах бывают именно такие. */
const pageStyles = `
	label, div > label {
		display: inline-block;
		margin-bottom: 8px;
		font: bold 20px serif;
		color: red;
		white-space: nowrap;
	}
`;

const look = (tag: LabelTag | undefined) => (
	<KitProvider labelTag={tag}>
		<style>{pageStyles}</style>
		<div style={{ width: 600 }}>
			<Field.Root required>
				<Field.Label data-testid='label'>Предполагаемая стоимость дополнительного оборудования</Field.Label>
				<Field.Control><Input data-testid='input'/></Field.Control>
			</Field.Root>
		</div>
	</KitProvider>
);

test.each(['span', 'div', 'label'] as const)('SC-7: подпись тегом %s выглядит и работает одинаково', async (tag) => {
	const screen = await render(look(undefined));
	const snapshot = () => {
		const { color, display, font, margin, whiteSpace } = getComputedStyle(byId('label'));
		const { height, left, top, width: labelWidth } = byId('label').getBoundingClientRect();

		return [color, display, font, margin, whiteSpace, height, left, top, labelWidth];
	};

	expect(byId('label').tagName).toBe('SPAN');

	const byDefault = snapshot();

	await screen.rerender(look(tag));
	expect(byId('label').tagName).toBe(tag.toUpperCase());
	expect(snapshot()).toEqual(byDefault);

	await page.getByTestId('label').click();
	expect(document.activeElement).toBe(byId('input'));
});

test('FD-6: без подписи контрол на всю ширину', async () => {
	await render(
		<div style={{ width: 600 }}>
			<Field.Root error='Нет'>
				<Field.Control><Input data-testid='input'/></Field.Control>
				<Field.Error data-testid='error'/>
			</Field.Root>
		</div>
	);

	expect([width(frame('input')), width(byId('error'))]).toEqual([600, 600]);
});

test('имя контрола берётся из подписи, свои aria-label и aria-labelledby важнее', async () => {
	await render(
		<Field.Root required>
			<Field.Label>Цена</Field.Label>
			<Field.Control>
				<Input data-testid='first'/>
				<Input data-testid='second' aria-label='Скидка'/>
				<Input data-testid='third' aria-labelledby='other'/>
				<b id='other'>Итого</b>
			</Field.Control>
		</Field.Root>
	);

	const named = (name: string) => page.getByRole('textbox', { name, exact: true }).element();

	expect([named('Цена'), named('Скидка'), named('Итого')]).toEqual([byId('first'), byId('second'), byId('third')]);
});

test('className, style и остальные пропсы страницы доходят до частей', async () => {
	await render(
		<Field.Root data-testid='root' className='row' style={{ marginTop: 7 }} labelColumns={5}>
			<Field.Label data-testid='label' className='caption' title='Подсказка'>Цена</Field.Label>
			<Field.Control data-testid='control' className='place'><Input/></Field.Control>
		</Field.Root>
	);

	expect([byId('root').classList.contains('row'), getComputedStyle(byId('root')).marginTop]).toEqual([true, '7px']);
	expect([byId('label').classList.contains('caption'), byId('label').title]).toEqual([true, 'Подсказка']);
	expect(byId('control').classList.contains('place')).toBe(true);
});
