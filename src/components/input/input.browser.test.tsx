import '#styles/tokens.css';

import { type ChangeEvent, createRef } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { Input } from './index';

const errorColor = 'rgb(220, 53, 69)';

const input = () => page.getByTestId('input').element() as HTMLInputElement;
/** Рамка поля: ближайший предок, она же получает className. */
const frame = () => input().parentElement as HTMLElement;
const frameStyle = () => getComputedStyle(frame());

beforeEach(() => {
	applyTheme('classic');
});

test('SC-1: высота 30px, ширина по месту', async () => {
	await render(<div style={{ width: 200 }}><Input data-testid='input'/></div>);

	const { width, height } = frame().getBoundingClientRect();

	expect([width, height]).toEqual([200, 30]);
});

test('SC-1: в строке рядом с другими поле сжимается, а не вылезает', async () => {
	await render(
		<div data-testid='row' style={{ display: 'flex', width: 60 }}>
			<Input data-testid='input'/>
			<Input/>
		</div>
	);

	expect(frame().getBoundingClientRect().width).toBe(30);
	expect(page.getByTestId('row').element().scrollWidth).toBe(60);
});

test('SC-2: ошибка красит рамку и под фокусом', async () => {
	await render(<Input data-testid='input' invalid/>);

	expect([frameStyle().borderColor, frameStyle().boxShadow]).toEqual([errorColor, 'none']);

	// иначе цвет прочитается в начале плавного перехода, ещё прежним
	frame().style.transition = 'none';
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(input());
	expect([frameStyle().borderColor, frameStyle().boxShadow]).toEqual([errorColor, 'none']);
});

test('фокус меняет цвет рамки, кольца нет', async () => {
	await render(<Input data-testid='input'/>);

	expect(frameStyle().borderColor).toBe('rgb(163, 208, 228)');

	await userEvent.keyboard('{Tab}');
	await expect.poll(() => frameStyle().borderColor).toBe('rgb(88, 144, 255)');
	expect([frameStyle().boxShadow, getComputedStyle(input()).outlineStyle]).toEqual(['none', 'none']);
});

test('SC-3: недоступное не получает фокус, только для чтения получает', async () => {
	const onValueChange = vi.fn();

	await render(
		<>
			<Input data-testid='input' disabled value='нет' onValueChange={onValueChange}/>
			<Input data-testid='readonly' readOnly value='можно' onValueChange={onValueChange}/>
		</>
	);

	const readonly = page.getByTestId('readonly').element() as HTMLInputElement;

	await page.getByTestId('input').click({ force: true });
	expect(document.activeElement).not.toBe(input());
	expect(frameStyle().opacity).toBe('0.65');

	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(readonly);

	await userEvent.keyboard('я');
	readonly.select();
	expect([readonly.value, document.getSelection()?.toString()]).toEqual(['можно', 'можно']);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('SC-3: fieldset делает поле недоступным и на вид', async () => {
	await render(<fieldset disabled><Input data-testid='input'/></fieldset>);

	expect(frameStyle().opacity).toBe('0.65');
});

test('SC-4: подсказка «Введите данные», проп важнее, пустая строка убирает', async () => {
	const screen = await render(<Input data-testid='input'/>);
	const { color, opacity } = getComputedStyle(input(), '::placeholder');

	expect(input().placeholder).toBe('Введите данные');
	expect([color, opacity]).toEqual(['rgba(0, 64, 90, 0.5)', '1']);

	await screen.rerender(<Input data-testid='input' placeholder='Имя'/>);
	expect(input().placeholder).toBe('Имя');

	await screen.rerender(<Input data-testid='input' placeholder=''/>);
	expect(input().placeholder).toBe('');
});

test('SC-5: значение от страницы не вызывает onValueChange', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<Input data-testid='input' value='а' onValueChange={onValueChange}/>);

	await screen.rerender(<Input data-testid='input' value='б' onValueChange={onValueChange}/>);
	expect(input().value).toBe('б');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('SC-6: то же значение второй раз не уходит', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' defaultValue='а' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}');
	input().select();
	await userEvent.keyboard('а');

	expect(input().value).toBe('а');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('IN-1: onValueChange на каждое изменение', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}абв');

	expect(onValueChange.mock.calls).toEqual([['а'], ['аб'], ['абв']]);
});

test('IN-2: null показан пустым, очищенное поле отдаёт пустую строку', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<Input data-testid='input' value='а' onValueChange={onValueChange}/>);

	await userEvent.keyboard('{Tab}{End}{Backspace}');
	expect(onValueChange.mock.calls).toEqual([['']]);

	await screen.rerender(<Input data-testid='input' value={null} onValueChange={onValueChange}/>);
	expect(input().value).toBe('');

	// null это заданное страницей значение: без её согласия текст не меняется
	await userEvent.keyboard('б');
	expect(onValueChange).toHaveBeenLastCalledWith('б');
	expect(input().value).toBe('');
});

test.each(['text', 'password', 'search', 'tel'] as const)('IN-3: пробелы по краям сохраняются, type=%s', async (type) => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' type={type} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab} а {Tab}');

	expect(input().value).toBe(' а ');
	expect(onValueChange).toHaveBeenLastCalledWith(' а ');
});

test('IN-5: кнопки очистки нет', async () => {
	await render(<div style={{ width: 200 }}><Input data-testid='input' type='search' defaultValue='абв'/></div>);

	// щёлкаем подряд по всему правому краю: там её рисует браузер
	for (const x of [170, 175, 180, 185, 190, 195]) {
		await userEvent.click(input(), { position: { x, y: 14 } });
	}

	expect(input().value).toBe('абв');
});

test('тема меняет поле целиком', async () => {
	await render(<Input data-testid='input' defaultValue='а'/>);

	const look = () => {
		const { backgroundColor, borderColor, borderRadius, color, fontFamily, fontSize, height } = frameStyle();

		return [backgroundColor, borderColor, height, borderRadius, color, fontFamily, fontSize];
	};
	const inputLook = () => {
		const { color, fontFamily, fontSize, paddingInline } = getComputedStyle(input());

		return [color, fontFamily, fontSize, paddingInline];
	};

	const classicFont = '"MS Sans Serif", arial, serif';

	expect(look()).toEqual([
		'rgb(255, 255, 255)', 'rgb(163, 208, 228)', '30px', '4px', 'rgb(0, 63, 89)', classicFont, '12px'
	]);
	expect(inputLook()).toEqual(['rgb(0, 63, 89)', classicFont, '12px', '9px']);

	applyTheme('probe');
	await expect.poll(look).toEqual([
		'rgb(255, 250, 240)', 'rgb(192, 132, 252)', '48px', '22px', 'rgb(20, 83, 45)', 'georgia, serif', '18px'
	]);
	expect(inputLook()).toEqual(['rgb(20, 83, 45)', 'georgia, serif', '18px', '18px']);
});

test('defaultValue работает без value', async () => {
	await render(<Input data-testid='input' defaultValue='а'/>);
	await userEvent.keyboard('{Tab}{End}б');

	expect(input().value).toBe('аб');
});

test('onChange, onInput и ref страницы работают', async () => {
	const onChange = vi.fn((event: ChangeEvent<HTMLInputElement>) => event.target.value);
	const onInput = vi.fn();
	const ref = createRef<HTMLInputElement>();

	await render(<Input data-testid='input' ref={ref} onChange={onChange} onInput={onInput}/>);
	expect(ref.current).toBe(input());

	ref.current?.focus();
	await userEvent.keyboard('а');
	expect(onChange).toHaveReturnedWith('а');
	expect(onInput).toHaveBeenCalledOnce();
});

test('className уходит на рамку, ширина страницы важнее, остальное на input', async () => {
	// стили страницы могут подключиться раньше стилей кита
	const pageStyles = document.createElement('style');

	pageStyles.textContent = '.narrow { inline-size: 120px; }';
	document.head.prepend(pageStyles);

	await render(<Input data-testid='input' className='narrow' name='code' inputMode='numeric' type='tel'/>);

	expect(frame().getBoundingClientRect().width).toBe(120);
	expect([input().name, input().inputMode, input().type, input().classList.contains('narrow')])
		.toEqual(['code', 'numeric', 'tel', false]);
	pageStyles.remove();
});
