import '#styles/tokens.css';

import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { MaskedInput } from './index';

const input = () => page.getByTestId('input').element() as HTMLInputElement;

const paste = async (text: string) => {
	const source = document.createElement('textarea');
	const { activeElement } = document;

	source.value = text;
	document.body.append(source);
	source.select();
	await userEvent.copy();
	source.remove();
	(activeElement as HTMLElement).focus();
	await userEvent.paste();
};

test('MI-1: лишнее не вводится', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='000000000' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}04a4b');

	expect(input().value).toBe('044');
	expect(onValueChange.mock.calls).toEqual([['0'], ['04'], ['044']]);
});

test('MI-1: длиннее маски не вводится', async () => {
	await render(<MaskedInput data-testid='input' mask='LA&'/>);
	await userEvent.keyboard('{Tab}zz %9');

	expect(input().value).toBe('zz%');
});

test('MI-2: постоянные знаки появляются сами', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='00-000/A' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}12345A');

	expect(input().value).toBe('12-345/A');
	expect(onValueChange).toHaveBeenLastCalledWith('12-345/A');
});

test('MI-2: постоянный знак можно набрать и самому', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A'/>);
	await userEvent.keyboard('{Tab}12-345/A');

	expect(input().value).toBe('12-345/A');
});

test('MI-3: недописанное без пробелов в конце', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='00-000/A' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}123');

	expect(input().value).toBe('12-3');
	expect(onValueChange).toHaveBeenLastCalledWith('12-3');
});

test('MI-3: в маске из нулей недописанное остаётся как есть', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000'/>);
	await userEvent.keyboard('{Tab}0445');

	expect(input().value).toBe('0445');
});

test('MI-4: вставка с пробелами не теряет цифры', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='000000000' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}');
	await paste('044 525 225');

	expect(input().value).toBe('044525225');
	expect(onValueChange).toHaveBeenLastCalledWith('044525225');
});

test('MI-4: во вставке постоянные знаки встают на место', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A'/>);
	await userEvent.keyboard('{Tab}');
	await paste('12 345 a');

	expect(input().value).toBe('12-345/a');
});

test('MI-4: вставка в середину', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000'/>);
	await userEvent.keyboard('{Tab}04');
	await paste(' 45 25 ');

	expect(input().value).toBe('044525');
});

test('MI-5: значение от страницы не обрезается первой правкой', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000' defaultValue='1234567890'/>);
	await userEvent.keyboard('{Tab}{Home}{Shift>}{ArrowRight}{/Shift}9');

	expect(input().value).toBe('9234567890');
});

test('MI-5: смена маски не меняет текст и не вызывает onValueChange', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(<MaskedInput data-testid='input' mask='00-000/A' value='12-345/A' onValueChange={onValueChange}/>);

	await rerender(<MaskedInput data-testid='input' mask='000000000' value='12-345/A' onValueChange={onValueChange}/>);

	expect(input().value).toBe('12-345/A');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('MI-5: пока текст не подходит маске, поле обычное', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000' defaultValue='12-345/A'/>);
	await userEvent.keyboard('{Tab}{End}x');

	expect(input().value).toBe('12-345/Ax');
});

test('MI-5: текст снова подошёл, маска действует', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000' defaultValue='1234567890'/>);
	await userEvent.keyboard('{Tab}{End}{Backspace}{Backspace}a');

	expect(input().value).toBe('12345678');
});

test('MI-6: без маски обычное поле', async () => {
	await render(<MaskedInput data-testid='input'/>);
	await userEvent.keyboard('{Tab}а1 -');

	expect(input().value).toBe('а1 -');
});

test('отмена возвращает прошлый текст', async () => {
	const { rerender } = await render(<MaskedInput data-testid='input' mask='0000'/>);

	await userEvent.keyboard('{Tab}12');
	// новый рендер не должен подключать маску заново: иначе отмена забудет прошлое
	await rerender(<MaskedInput data-testid='input' mask='0000' placeholder='код'/>);
	await userEvent.keyboard('3{Control>}z{/Control}');

	expect(input().value).toBe('12');
});
